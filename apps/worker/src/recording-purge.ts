/**
 * Purge call recordings past retention.
 * Mirrors apps/api/src/common/recording-retention.ts (DEFAULT = 90 days).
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
  const cutoff = retentionCutoff(now);

  const expired = await prisma.callRecording.findMany({
    where: {
      OR: [{ retainedUntil: { lt: now } }, { retainedUntil: null, createdAt: { lt: cutoff } }],
    },
    take: limit,
    select: { id: true, storagePath: true },
  });

  for (const row of expired) {
    safeUnlink(root, row.storagePath);
    await prisma.callRecording.delete({ where: { id: row.id } }).catch(() => undefined);
  }

  return { deleted: expired.length };
}
