/**
 * Reclaim expired dialer hopper leases so crashed agents do not permanently lock leads.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export type HopperReclaimResult = {
  released: number;
  at: string;
};

export async function reclaimExpiredHopperLeases(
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
