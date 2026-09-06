import { Injectable, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Response } from 'express';
import {
  signRecording,
  verifyRecordingSignature,
  silentWav,
} from '../common/recording-sign.js';
import {
  assertRecordingId,
  demoRecordingDir,
  demoRecordingFileName,
} from '../common/safe-recording-path.js';
import {
  DEFAULT_RECORDING_RETENTION_DAYS,
  computeRetainedUntil,
  isRecordingExpired,
} from '../common/recording-retention.js';

const prisma = new PrismaClient();

@Injectable()
export class RecordingsService {
  private async retentionDaysForOrg(organizationId: string | null | undefined): Promise<number> {
    if (!organizationId) return DEFAULT_RECORDING_RETENTION_DAYS;
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { recordingRetentionDays: true },
    });
    const days = org?.recordingRetentionDays ?? DEFAULT_RECORDING_RETENTION_DAYS;
    return Math.min(3650, Math.max(1, days));
  }

  async retentionPolicy(organizationId: string | null) {
    const retentionDays = await this.retentionDaysForOrg(organizationId);
    return {
      retentionDays,
      description: `Call recordings are retained for ${retentionDays} days, then purged by the background worker.`,
    };
  }

  async list(userOrgId: string | null, userRole: string, filter: { agentId?: string; campaignId?: string; from?: string; to?: string }) {
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const where: Record<string, unknown> = userRole === 'PLATFORM_SUPER_ADMIN' ? {} : { organizationId: userOrgId };
    if (filter.from || filter.to) {
      where.createdAt = {
        ...(filter.from ? { gte: new Date(filter.from) } : {}),
        ...(filter.to ? { lte: new Date(filter.to) } : {}),
      };
    }

    const rows = await prisma.callRecording.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const daysByOrg = new Map<string, number>();
    const result = [];
    for (const r of rows) {
      let days = daysByOrg.get(r.organizationId);
      if (days === undefined) {
        days = await this.retentionDaysForOrg(r.organizationId);
        daysByOrg.set(r.organizationId, days);
      }
      const playback = this.buildPlaybackMeta(r.id);
      const retainedUntil = r.retainedUntil ?? computeRetainedUntil(r.createdAt, days);
      const hasAudio = this.audioFileExists(r.id, r.storagePath);
      result.push({
        id: r.id,
        callId: r.callId,
        leadName: r.leadName,
        agentName: r.agentName,
        campaignName: r.campaignName,
        direction: r.direction,
        durationSec: r.durationSec,
        mimeType: r.mimeType,
        sizeBytes: r.sizeBytes,
        retainedUntil: retainedUntil.toISOString(),
        createdAt: r.createdAt.toISOString(),
        hasAudio,
        audioStatus: hasAudio ? 'available' : 'UNAVAILABLE',
        playbackUrl: hasAudio ? playback.url : null,
        playbackExpiresAt: hasAudio ? playback.expiresAt : null,
        expired: isRecordingExpired(r, new Date(), days),
      });
    }
    return result;
  }

  async get(id: string, userOrgId: string | null, userRole: string) {
    const row = await prisma.callRecording.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Recording not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && row.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    const days = await this.retentionDaysForOrg(row.organizationId);
    if (isRecordingExpired(row, new Date(), days)) {
      throw new NotFoundException({ code: 'RECORDING_EXPIRED', message: 'Recording past retention period' });
    }
    const hasAudio = this.audioFileExists(row.id, row.storagePath);
    const playback = hasAudio ? this.buildPlaybackMeta(row.id) : null;
    const retainedUntil = row.retainedUntil ?? computeRetainedUntil(row.createdAt, days);
    return {
      ...row,
      createdAt: row.createdAt.toISOString(),
      retainedUntil: retainedUntil.toISOString(),
      hasAudio,
      audioStatus: hasAudio ? 'available' : 'UNAVAILABLE',
      playbackUrl: playback?.url ?? null,
      playbackExpiresAt: playback?.expiresAt ?? null,
    };
  }

  async getPlayback(id: string, userOrgId: string | null, userRole: string) {
    const row = await this.get(id, userOrgId, userRole);
    if (!row.hasAudio || !row.playbackUrl) {
      throw new NotFoundException({
        code: 'AUDIO_UNAVAILABLE',
        message: 'Recording metadata exists but audio file is missing. Provider ingest not configured.',
      });
    }
    return {
      id,
      url: row.playbackUrl,
      expiresAt: row.playbackExpiresAt,
      mimeType: row.mimeType,
      durationSec: row.durationSec,
      hasAudio: true,
      audioStatus: 'available' as const,
    };
  }

  async streamPublic(id: string, expires: string, sig: string, res: Response) {
    assertRecordingId(id);
    const expiresMs = Number(expires);
    if (!verifyRecordingSignature(id, expiresMs, sig)) {
      throw new BadRequestException({ code: 'INVALID_SIGNATURE', message: 'Link expired or invalid' });
    }

    const row = await prisma.callRecording.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Recording not found' });
    const days = await this.retentionDaysForOrg(row.organizationId);
    if (isRecordingExpired(row, new Date(), days)) {
      throw new NotFoundException({ code: 'RECORDING_EXPIRED', message: 'Recording past retention period' });
    }

    const root = process.env.RECORDINGS_ROOT ?? join(process.cwd(), 'recordings');
    const safeId = assertRecordingId(row.id);
    const expectedStorage = `demo/${safeId}.wav`;
    if (row.storagePath.replace(/\\/g, '/') !== expectedStorage) {
      throw new BadRequestException({ code: 'INVALID_PATH', message: 'Recording storage path mismatch' });
    }

    const fileName = demoRecordingFileName(safeId);
    const fileDir = demoRecordingDir(root);
    const filePath = join(fileDir, fileName);

    res.setHeader('Content-Type', row.mimeType || 'audio/wav');
    res.setHeader('Cache-Control', 'private, max-age=3600');

    if (existsSync(filePath)) {
      res.sendFile(fileName, { root: fileDir });
      return;
    }

    // Never pretend silence is a real recording in production.
    if (process.env.ALLOW_SILENT_RECORDING_PLACEHOLDER === 'true') {
      const wav = silentWav(Math.max(1, Math.min(row.durationSec || 1, 30)));
      res.setHeader('Content-Length', String(wav.length));
      res.send(wav);
      return;
    }

    throw new NotFoundException({
      code: 'AUDIO_UNAVAILABLE',
      message: 'Recording metadata exists but audio file is missing. Provider ingest not configured.',
    });
  }

  /** True only when a real audio file exists on disk (never silent placeholders). */
  private audioFileExists(id: string, storagePath: string): boolean {
    const safeId = assertRecordingId(id);
    const expectedStorage = `demo/${safeId}.wav`;
    if (storagePath.replace(/\\/g, '/') !== expectedStorage) return false;
    const root = process.env.RECORDINGS_ROOT ?? join(process.cwd(), 'recordings');
    return existsSync(join(demoRecordingDir(root), demoRecordingFileName(safeId)));
  }

  private buildPlaybackMeta(id: string) {
    const expiresMs = Date.now() + 3_600_000;
    const sig = signRecording(id, expiresMs);
    const webBase = process.env.WEB_URL ?? process.env.APP_URL ?? 'http://localhost:3000';
    const url = `${webBase}/api/recordings/${id}/stream?expires=${expiresMs}&sig=${sig}`;
    return {
      url,
      expiresAt: new Date(expiresMs).toISOString(),
    };
  }
}
