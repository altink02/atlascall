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
  retentionPolicy() {
    return {
      retentionDays: DEFAULT_RECORDING_RETENTION_DAYS,
      description: `Call recordings are retained for ${DEFAULT_RECORDING_RETENTION_DAYS} days, then purged by the background worker.`,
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

    return rows.map((r) => {
      const playback = this.buildPlaybackMeta(r.id, r.durationSec);
      const retainedUntil = r.retainedUntil ?? computeRetainedUntil(r.createdAt);
      return {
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
        hasAudio: true,
        playbackUrl: playback.url,
        playbackExpiresAt: playback.expiresAt,
        expired: isRecordingExpired(r),
      };
    });
  }

  async get(id: string, userOrgId: string | null, userRole: string) {
    const row = await prisma.callRecording.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Recording not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && row.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    if (isRecordingExpired(row)) {
      throw new NotFoundException({ code: 'RECORDING_EXPIRED', message: 'Recording past retention period' });
    }
    const playback = this.buildPlaybackMeta(row.id, row.durationSec);
    const retainedUntil = row.retainedUntil ?? computeRetainedUntil(row.createdAt);
    return {
      ...row,
      createdAt: row.createdAt.toISOString(),
      retainedUntil: retainedUntil.toISOString(),
      playbackUrl: playback.url,
      playbackExpiresAt: playback.expiresAt,
    };
  }

  getPlayback(id: string, userOrgId: string | null, userRole: string) {
    return this.get(id, userOrgId, userRole).then((row) => {
      const playback = this.buildPlaybackMeta(id, row.durationSec);
      return {
        id,
        url: playback.url,
        expiresAt: playback.expiresAt,
        mimeType: row.mimeType,
        durationSec: row.durationSec,
      };
    });
  }

  async streamPublic(id: string, expires: string, sig: string, res: Response) {
    assertRecordingId(id);
    const expiresMs = Number(expires);
    if (!verifyRecordingSignature(id, expiresMs, sig)) {
      throw new BadRequestException({ code: 'INVALID_SIGNATURE', message: 'Link expired or invalid' });
    }

    const row = await prisma.callRecording.findUnique({ where: { id } });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Recording not found' });
    if (isRecordingExpired(row)) {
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

    const wav = silentWav(Math.max(1, Math.min(row.durationSec || 1, 30)));
    res.setHeader('Content-Length', String(wav.length));
    res.send(wav);
  }

  private buildPlaybackMeta(id: string, _durationSec: number) {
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
