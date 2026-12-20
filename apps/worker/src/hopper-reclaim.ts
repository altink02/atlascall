/**
 * Reclaim expired dialer hopper leases so crashed agents do not permanently lock leads.
 *
 * The Prisma client is injected (as in `recording-purge.ts` and `job-reclaim.ts`)
 * so the worker process owns exactly one connection pool and the behaviour is
 * testable without a database.
 */
export type HopperReclaimPrisma = {
  dialerHopperEntry: {
    updateMany: (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => Promise<{ count: number }>;
  };
};

export type HopperReclaimResult = {
  released: number;
  at: string;
};

export async function reclaimExpiredHopperLeases(
  prisma: HopperReclaimPrisma,
  now = new Date(),
): Promise<HopperReclaimResult> {
  const result = await prisma.dialerHopperEntry.updateMany({
    where: {
      lockedByAgent: { not: null },
      leaseExpiresAt: { lte: now },
    },
    data: {
      lockedByAgent: null,
      lockedAt: null,
      leaseExpiresAt: null,
      leaseToken: null,
    },
  });
  return { released: result.count, at: now.toISOString() };
}
