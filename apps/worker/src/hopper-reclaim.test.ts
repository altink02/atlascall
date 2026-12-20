import { describe, expect, it, vi } from "vitest";
import { reclaimExpiredHopperLeases } from "./hopper-reclaim.js";

function fakePrisma(count: number) {
  const updateMany = vi.fn(async (_args: { where: Record<string, unknown>; data: Record<string, unknown> }) => ({
    count,
  }));
  return { prisma: { dialerHopperEntry: { updateMany } }, updateMany };
}

describe("reclaimExpiredHopperLeases", () => {
  it("releases leases that expired at or before now", async () => {
    const { prisma, updateMany } = fakePrisma(2);
    const now = new Date("2026-12-20T12:00:00.000Z");

    const result = await reclaimExpiredHopperLeases(prisma, now);

    expect(result).toEqual({ released: 2, at: now.toISOString() });
    const args = updateMany.mock.calls[0]?.[0] as unknown as {
      where: { lockedByAgent: { not: null }; leaseExpiresAt: { lte: Date } };
      data: Record<string, unknown>;
    };
    expect(args.where.lockedByAgent).toEqual({ not: null });
    expect(args.where.leaseExpiresAt.lte).toBe(now);
    expect(args.data).toEqual({
      lockedByAgent: null,
      lockedAt: null,
      leaseExpiresAt: null,
      leaseToken: null,
    });
  });

  it("reports zero when nothing was leased", async () => {
    const { prisma } = fakePrisma(0);
    const result = await reclaimExpiredHopperLeases(prisma, new Date("2026-12-20T12:00:00.000Z"));
    expect(result.released).toBe(0);
  });
});
