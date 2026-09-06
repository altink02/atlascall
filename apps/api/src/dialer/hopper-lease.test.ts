import { describe, expect, it } from "vitest";
import {
  hopperLeaseClear,
  hopperLeaseSet,
  isHopperEntryClaimable,
  isHopperLeaseExpired,
} from "./hopper-lease.js";

describe("hopper-lease helpers", () => {
  it("clears all lease fields", () => {
    expect(hopperLeaseClear()).toEqual({
      lockedByAgent: null,
      lockedAt: null,
      leaseExpiresAt: null,
      leaseToken: null,
    });
  });

  it("sets lease with TTL", () => {
    const now = new Date("2026-09-06T12:00:00.000Z");
    const lease = hopperLeaseSet("agent-1", "tok", now, 60_000);
    expect(lease.lockedByAgent).toBe("agent-1");
    expect(lease.leaseToken).toBe("tok");
    expect(lease.leaseExpiresAt.toISOString()).toBe("2026-09-06T12:01:00.000Z");
  });

  it("treats null expiry as expired / claimable when locked", () => {
    expect(isHopperLeaseExpired(null)).toBe(true);
    expect(
      isHopperEntryClaimable({ lockedByAgent: "x", leaseExpiresAt: null }),
    ).toBe(true);
  });

  it("unlocked entries are claimable", () => {
    expect(
      isHopperEntryClaimable({ lockedByAgent: null, leaseExpiresAt: null }),
    ).toBe(true);
  });

  it("active lease is not claimable", () => {
    const now = new Date("2026-09-06T12:00:00.000Z");
    const future = new Date("2026-09-06T12:05:00.000Z");
    expect(
      isHopperEntryClaimable(
        { lockedByAgent: "other", leaseExpiresAt: future },
        now,
      ),
    ).toBe(false);
  });

  it("expired lease is claimable", () => {
    const now = new Date("2026-09-06T12:00:00.000Z");
    const past = new Date("2026-09-06T11:00:00.000Z");
    expect(
      isHopperEntryClaimable(
        { lockedByAgent: "other", leaseExpiresAt: past },
        now,
      ),
    ).toBe(true);
  });
});
