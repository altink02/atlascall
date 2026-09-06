import { Injectable } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import {
  HOPPER_CLAIM_RETRIES,
  HOPPER_LEASE_TTL_MS,
  hopperLeaseClear,
  hopperLeaseSet,
  isHopperEntryClaimable,
} from "./hopper-lease.js";

const prisma = new PrismaClient();

export type ClaimedHopperLead = {
  entryId: string;
  leadId: string;
  campaignId: string;
  leaseToken: string;
  leaseExpiresAt: Date;
};

@Injectable()
export class HopperLeaseService {
  /** Release every expired lease for a campaign (or all orgs if campaignId omitted). */
  async expireStaleLeases(campaignId?: string, now = new Date()): Promise<number> {
    const result = await prisma.dialerHopperEntry.updateMany({
      where: {
        lockedByAgent: { not: null },
        leaseExpiresAt: { lte: now },
        ...(campaignId ? { campaignId } : {}),
      },
      data: hopperLeaseClear(),
    });
    return result.count;
  }

  /**
   * Atomically lease the next unlocked (or expired) hopper entry for a campaign.
   * Retries on CAS conflict. Returns null when the queue is empty.
   */
  async claimNext(
    campaignId: string,
    agentId: string,
    ttlMs = HOPPER_LEASE_TTL_MS,
  ): Promise<ClaimedHopperLead | null> {
    const now = new Date();
    await this.expireStaleLeases(campaignId, now);

    for (let attempt = 0; attempt < HOPPER_CLAIM_RETRIES; attempt++) {
      const candidates = await prisma.dialerHopperEntry.findMany({
        where: {
          campaignId,
          OR: [
            { lockedByAgent: null },
            { leaseExpiresAt: { lte: now } },
            { AND: [{ lockedByAgent: { not: null } }, { leaseExpiresAt: null }] },
          ],
        },
        orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
        take: 8,
      });

      for (const entry of candidates) {
        if (!isHopperEntryClaimable(entry, now) && entry.lockedByAgent !== agentId) {
          continue;
        }
        // Re-claim own expired/stale lock or free entry.
        if (
          entry.lockedByAgent &&
          entry.lockedByAgent !== agentId &&
          !isHopperEntryClaimable(entry, now)
        ) {
          continue;
        }

        const token = randomUUID();
        const lease = hopperLeaseSet(agentId, token, now, ttlMs);
        const cas = await prisma.dialerHopperEntry.updateMany({
          where: {
            id: entry.id,
            OR: [
              { lockedByAgent: null },
              { leaseExpiresAt: { lte: now } },
              { lockedByAgent: agentId },
              { AND: [{ lockedByAgent: { not: null } }, { leaseExpiresAt: null }] },
            ],
          },
          data: lease,
        });

        if (cas.count === 1) {
          return {
            entryId: entry.id,
            leadId: entry.leadId,
            campaignId: entry.campaignId,
            leaseToken: token,
            leaseExpiresAt: lease.leaseExpiresAt,
          };
        }
      }

      if (candidates.length === 0) return null;
      // Contention — brief backoff then retry.
      await new Promise((r) => setTimeout(r, 15 + attempt * 20));
    }

    return null;
  }

  /** Unlock after skip / dial fail / unanswered — only if this agent still holds the lease. */
  async release(
    campaignId: string,
    leadId: string,
    agentId: string,
    opts?: { bumpPriority?: number },
  ): Promise<boolean> {
    const result = await prisma.dialerHopperEntry.updateMany({
      where: { campaignId, leadId, lockedByAgent: agentId },
      data: {
        ...hopperLeaseClear(),
        ...(opts?.bumpPriority
          ? { priority: { increment: opts.bumpPriority } }
          : {}),
      },
    });
    return result.count > 0;
  }

  /** Permanent removal from hopper (disposition complete / DNC). */
  async remove(campaignId: string, leadId: string): Promise<number> {
    const result = await prisma.dialerHopperEntry.deleteMany({
      where: { campaignId, leadId },
    });
    return result.count;
  }

  /** Extend lease while agent is still working the lead (optional heartbeat). */
  async renew(
    campaignId: string,
    leadId: string,
    agentId: string,
    leaseToken: string,
    ttlMs = HOPPER_LEASE_TTL_MS,
  ): Promise<boolean> {
    const now = new Date();
    const result = await prisma.dialerHopperEntry.updateMany({
      where: { campaignId, leadId, lockedByAgent: agentId, leaseToken },
      data: {
        leaseExpiresAt: new Date(now.getTime() + ttlMs),
        lockedAt: now,
      },
    });
    return result.count > 0;
  }
}
