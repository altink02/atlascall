/**
 * Durable campaign hopper leases (Postgres SoT — Redis optional later).
 * Claim is compare-and-set so two agents cannot lease the same lead.
 */

export const HOPPER_LEASE_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const HOPPER_CLAIM_RETRIES = 5;

export type HopperLeaseClear = {
  lockedByAgent: null;
  lockedAt: null;
  leaseExpiresAt: null;
  leaseToken: null;
};

export type HopperLeaseSet = {
  lockedByAgent: string;
  lockedAt: Date;
  leaseExpiresAt: Date;
  leaseToken: string;
};

/** Clear lease fields (unlock / expire). */
export function hopperLeaseClear(): HopperLeaseClear {
  return {
    lockedByAgent: null,
    lockedAt: null,
    leaseExpiresAt: null,
    leaseToken: null,
  };
}

export function hopperLeaseSet(
  agentId: string,
  token: string,
  now = new Date(),
  ttlMs = HOPPER_LEASE_TTL_MS,
): HopperLeaseSet {
  return {
    lockedByAgent: agentId,
    lockedAt: now,
    leaseExpiresAt: new Date(now.getTime() + ttlMs),
    leaseToken: token,
  };
}

/** Entry is free if unlocked or lease expired. */
export function isHopperLeaseExpired(
  leaseExpiresAt: Date | null | undefined,
  now = new Date(),
): boolean {
  if (!leaseExpiresAt) return true;
  return leaseExpiresAt.getTime() <= now.getTime();
}

export function isHopperEntryClaimable(entry: {
  lockedByAgent: string | null;
  leaseExpiresAt: Date | null;
}, now = new Date()): boolean {
  if (!entry.lockedByAgent) return true;
  return isHopperLeaseExpired(entry.leaseExpiresAt, now);
}
