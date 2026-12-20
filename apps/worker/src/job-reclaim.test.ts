import { describe, expect, it, vi } from "vitest";
import { DEFAULT_STALE_AFTER_MS, reclaimStaleJobs } from "./job-reclaim.js";

function fakePrisma(count: number) {
  const updateMany = vi.fn(async (_args: { where: Record<string, unknown>; data: Record<string, unknown> }) => ({
    count,
  }));
  return { prisma: { backgroundJob: { updateMany } }, updateMany };
}

describe("reclaimStaleJobs", () => {
  it("requeues jobs whose lock is older than the stale window", async () => {
    const { prisma, updateMany } = fakePrisma(3);
    const now = new Date("2026-12-20T12:00:00.000Z");

    const result = await reclaimStaleJobs(prisma, { now });

    expect(result).toEqual({ requeued: 3, at: now.toISOString() });
    const args = updateMany.mock.calls[0]?.[0] as unknown as {
      where: { status: string; lockedAt: { lte: Date } };
      data: { status: string; lockedAt: null; lockedBy: null };
    };
    expect(args.where.status).toBe("processing");
    expect(args.where.lockedAt.lte.toISOString()).toBe(
      new Date(now.getTime() - DEFAULT_STALE_AFTER_MS).toISOString(),
    );
    expect(args.data).toMatchObject({ status: "pending", lockedAt: null, lockedBy: null });
  });

  it("honours a custom stale window", async () => {
    const { prisma, updateMany } = fakePrisma(0);
    const now = new Date("2026-12-20T12:00:00.000Z");

    await reclaimStaleJobs(prisma, { now, staleAfterMs: 60_000 });

    const args = updateMany.mock.calls[0]?.[0] as unknown as { where: { lockedAt: { lte: Date } } };
    expect(args.where.lockedAt.lte.toISOString()).toBe("2026-12-20T11:59:00.000Z");
  });

  it("does not touch jobs that are still running, pending, or finished", async () => {
    const { prisma, updateMany } = fakePrisma(0);
    await reclaimStaleJobs(prisma, { now: new Date("2026-12-20T12:00:00.000Z") });

    const args = updateMany.mock.calls[0]?.[0] as unknown as { where: Record<string, unknown> };
    expect(Object.keys(args.where).sort()).toEqual(["lockedAt", "status"]);
    expect(args.where.status).toBe("processing");
  });
});
