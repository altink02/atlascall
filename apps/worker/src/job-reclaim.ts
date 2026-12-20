/**
 * Recover background jobs abandoned mid-flight.
 *
 * `claimJobs()` marks a job `processing` with `lockedAt`/`lockedBy`. If the
 * worker is killed, redeployed, or the instance is recycled, that row stays
 * `processing` forever — `claimJobs()` only scans `pending`/`failed`, so the job
 * (and every webhook retry behind it) silently stops. This sweep returns stale
 * `processing` rows to the queue.
 *
 * Exhausted jobs do not loop: `claimJobs()` marks a job `dead` when
 * `attempts >= maxAttempts`, which is exactly the state a requeued job reaches
 * after its final attempt.
 */
export type JobReclaimPrisma = {
  backgroundJob: {
    updateMany: (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => Promise<{ count: number }>;
  };
};

export type JobReclaimResult = {
  requeued: number;
  at: string;
};

/** A job locked longer than this is assumed abandoned. */
export const DEFAULT_STALE_AFTER_MS = 10 * 60_000;

export async function reclaimStaleJobs(
  prisma: JobReclaimPrisma,
  options: { now?: Date; staleAfterMs?: number } = {},
): Promise<JobReclaimResult> {
  const now = options.now ?? new Date();
  const staleAfterMs = options.staleAfterMs ?? DEFAULT_STALE_AFTER_MS;
  const cutoff = new Date(now.getTime() - staleAfterMs);

  const result = await prisma.backgroundJob.updateMany({
    where: {
      status: "processing",
      lockedAt: { lte: cutoff },
    },
    data: {
      status: "pending",
      lockedAt: null,
      lockedBy: null,
      lastError: "reclaimed after stale worker lock",
    },
  });

  return { requeued: result.count, at: now.toISOString() };
}
