/**
 * Purge call recordings past retention (per-org days when retainedUntil is null).
 */
import { existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import type { PrismaClient } from "@prisma/client";

export const DEFAULT_RECORDING_RETENTION_DAYS = 90;

function retentionCutoff(now = new Date(), days = DEFAULT_RECORDING_RETENTION_DAYS): Date {
  const d = new Date(now.getTime());
  d.setUTCDate(d.getUTCDate() - Math.max(1, Math.floor(days)));
  return d;
}

function safeUnlink(root: string, storagePath: string) {
  const normalized = storagePath.replace(/\\/g, "/");
  if (!normalized.startsWith("demo/") || normalized.includes("..")) return;
  const fileName = normalized.slice("demo/".length);
  if (!/^[a-z0-9_-]+\.wav$/i.test(fileName)) return;
  const full = join(root, "demo", fileName);
  if (existsSync(full)) {
    try {
      unlinkSync(full);
    } catch {
      /* ignore FS errors — DB row still removed */
    }
  }
}

export async function purgeExpiredRecordings(
  prisma: PrismaClient,
  opts?: { limit?: number; now?: Date; recordingsRoot?: string },
): Promise<{ deleted: number }> {
  const now = opts?.now ?? new Date();
  const limit = opts?.limit ?? 50;
  const root = opts?.recordingsRoot ?? process.env.RECORDINGS_ROOT ?? join(process.cwd(), "recordings");

  // Explicit expiry first
  const byDate = await prisma.callRecording.findMany({
    where: { retainedUntil: { lt: now } },
    take: limit,
    select: { id: true, storagePath: true, organizationId: true, createdAt: true, retainedUntil: true },
  });

  const remaining = Math.max(0, limit - byDate.length);
  const nullRetention =
    remaining > 0
      ? await prisma.callRecording.findMany({
          where: { retainedUntil: null },
          take: remaining * 3,
          select: {
            id: true,
            storagePath: true,
            organizationId: true,
            createdAt: true,
            retainedUntil: true,
            organization: { select: { recordingRetentionDays: true } },
          },
        })
      : [];

  const expiredNull = nullRetention.filter((row: { createdAt: Date; organization: { recordingRetentionDays: number } | null }) => {
    const days = row.organization?.recordingRetentionDays ?? DEFAULT_RECORDING_RETENTION_DAYS;
    return row.createdAt.getTime() < retentionCutoff(now, days).getTime();
  }).slice(0, remaining);

  const expired = [...byDate, ...expiredNull];
  for (const row of expired) {
    safeUnlink(root, row.storagePath);
    await prisma.callRecording.delete({ where: { id: row.id } }).catch(() => undefined);
  }

  return { deleted: expired.length };
}
