import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaClient, UserRole } from "@prisma/client";
import {
  assertQuotaAvailable,
  buildQuotaSnapshot,
  getPlan,
  matchDestinationRate,
  quoteCallCharge,
  roleToQuotaResource,
  type PlanCode,
  type QuotaResource,
  type QuotaSnapshot,
  type RateQuote,
} from "@atlascall/billing";

const prisma = new PrismaClient();

@Injectable()
export class EntitlementService {
  async getPlanCode(organizationId: string): Promise<PlanCode> {
    const sub = await prisma.subscription.findUnique({ where: { organizationId } });
    if (sub?.planCode) return sub.planCode as PlanCode;
    const org = await prisma.organization.findUnique({ where: { id: organizationId } });
    const fromProfile = (org?.businessProfile as { planCode?: string } | null)?.planCode;
    if (fromProfile && ["starter", "growth", "scale", "enterprise"].includes(fromProfile)) {
      return fromProfile as PlanCode;
    }
    return "growth";
  }

  async getOverrides(organizationId: string): Promise<Map<string, number>> {
    const rows = await prisma.tenantQuotaOverride.findMany({ where: { organizationId } });
    return new Map(rows.map((r) => [r.resource, r.limitValue]));
  }

  async countRole(organizationId: string, role: UserRole): Promise<number> {
    return prisma.user.count({
      where: { organizationId, role, active: true },
    });
  }

  async getQuota(organizationId: string, resource: QuotaResource): Promise<QuotaSnapshot> {
    const planCode = await this.getPlanCode(organizationId);
    const plan = getPlan(planCode);
    const overrides = await this.getOverrides(organizationId);
    const used = await this.usageFor(organizationId, resource);
    return buildQuotaSnapshot({
      resource,
      plan,
      used,
      override: overrides.get(resource) ?? null,
    });
  }

  async listQuotas(organizationId: string): Promise<QuotaSnapshot[]> {
    const resources: QuotaResource[] = [
      "admins",
      "agents",
      "managers",
      "campaigns",
      "concurrent_calls",
      "dids",
      "seats",
    ];
    const out: QuotaSnapshot[] = [];
    for (const resource of resources) {
      out.push(await this.getQuota(organizationId, resource));
    }
    return out;
  }

  private async usageFor(organizationId: string, resource: QuotaResource): Promise<number> {
    switch (resource) {
      case "admins":
        return this.countRole(organizationId, "TENANT_ADMIN");
      case "agents":
        return this.countRole(organizationId, "AGENT");
      case "managers":
        return this.countRole(organizationId, "SUPERVISOR");
      case "campaigns":
        return prisma.campaign.count({
          where: { organizationId, state: { not: "archived" } },
        });
      case "concurrent_calls":
        return prisma.call.count({
          where: {
            organizationId,
            status: { in: ["initiated", "ringing", "answered"] },
            endedAt: null,
          },
        });
      case "dids":
        return prisma.didNumber.count({
          where: { organizationId, status: "assigned" },
        });
      case "seats":
        return prisma.user.count({
          where: {
            organizationId,
            active: true,
            role: { in: ["TENANT_ADMIN", "SUPERVISOR", "AGENT", "VIEWER"] },
          },
        });
      case "calls_per_day": {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        return prisma.call.count({
          where: { organizationId, startedAt: { gte: start } },
        });
      }
      case "calls_per_month": {
        const start = new Date();
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        return prisma.call.count({
          where: { organizationId, startedAt: { gte: start } },
        });
      }
      default:
        return 0;
    }
  }

  async assertCanCreateUser(organizationId: string, role: string) {
    const resource = roleToQuotaResource(role);
    if (resource) {
      const snap = await this.getQuota(organizationId, resource);
      try {
        assertQuotaAvailable(snap, resource);
      } catch (e) {
        const message = e instanceof Error ? e.message.replace(/^QUOTA_EXCEEDED:\s*/, "") : "Quota exceeded";
        throw new BadRequestException({
          code: "QUOTA_EXCEEDED",
          message:
            role === "AGENT"
              ? `Agent limit reached. This customer is allowed ${snap.limit} agents and currently has ${snap.used}. Increase the plan limit or upgrade the customer.`
              : message,
        });
      }

      if (!snap.unlimited && snap.softWarn) {
        const admins = await prisma.user.findMany({
          where: { organizationId, role: "TENANT_ADMIN", active: true },
          select: { id: true },
        });
        for (const admin of admins) {
          const prefs = await prisma.notificationPreference.findUnique({
            where: { userId: admin.id },
          });
          if (prefs && !prefs.quotaAlerts) continue;
          await prisma.notification
            .create({
              data: {
                userId: admin.id,
                organizationId,
                type: "quota_warning",
                title: `${resource} quota nearly full`,
                body: `Using ${snap.used} of ${snap.limit} ${resource}.`,
                href: "/app/users",
                metadata: { resource, used: snap.used, limit: snap.limit },
              },
            })
            .catch(() => undefined);
        }
      }
    }

    const seats = await this.getQuota(organizationId, "seats");
    if (!seats.unlimited && seats.used >= seats.limit) {
      throw new BadRequestException({
        code: "QUOTA_EXCEEDED",
        message: `Seat limit reached (${seats.used}/${seats.limit}).`,
      });
    }
  }

  async assertCanCreateCampaign(organizationId: string) {
    const snap = await this.getQuota(organizationId, "campaigns");
    try {
      assertQuotaAvailable(snap, "campaigns");
    } catch (e) {
      throw new BadRequestException({
        code: "QUOTA_EXCEEDED",
        message:
          e instanceof Error
            ? e.message.replace(/^QUOTA_EXCEEDED:\s*/, "")
            : "Campaign quota exceeded",
      });
    }
  }

  async assertCanAssignDid(organizationId: string) {
    const snap = await this.getQuota(organizationId, "dids");
    try {
      assertQuotaAvailable(snap, "dids");
    } catch (e) {
      throw new BadRequestException({
        code: "QUOTA_EXCEEDED",
        message:
          e instanceof Error
            ? e.message.replace(/^QUOTA_EXCEEDED:\s*/, "")
            : `DID limit reached (${snap.used}/${snap.limit}).`,
      });
    }
  }

  async resolveRate(destination: string): Promise<RateQuote> {
    const rates = await prisma.destinationRate.findMany({
      where: { enabled: true, effectiveFrom: { lte: new Date() } },
      orderBy: { prefix: "desc" },
    });
    const matched = matchDestinationRate(destination, rates);
    if (!matched) {
      return {
        rateId: null,
        prefix: "",
        sellMilliCentsPerMinute: 10000,
        buyMilliCentsPerMinute: 5000,
        connectionFeeMilliCents: 0,
        billingIncrementSec: 60,
        minChargeMilliCents: 1000,
      };
    }
    return {
      rateId: matched.id,
      prefix: matched.prefix,
      sellMilliCentsPerMinute: matched.sellMilliCentsPerMinute,
      buyMilliCentsPerMinute: matched.buyMilliCentsPerMinute,
      connectionFeeMilliCents: matched.connectionFeeMilliCents,
      billingIncrementSec: matched.billingIncrementSec,
      minChargeMilliCents: matched.minChargeMilliCents,
    };
  }

  /** Minimum charge estimate for pre-auth (1 billing increment). */
  async estimateMinimumChargeCents(destination: string): Promise<{
    estimatedCents: number;
    rate: RateQuote;
  }> {
    const rate = await this.resolveRate(destination);
    const quote = quoteCallCharge({ durationSec: rate.billingIncrementSec, rate });
    return { estimatedCents: Math.max(1, quote.chargeCents), rate };
  }

  async setOverride(
    organizationId: string,
    resource: QuotaResource,
    limitValue: number,
  ) {
    return prisma.tenantQuotaOverride.upsert({
      where: {
        organizationId_resource: { organizationId, resource },
      },
      create: { organizationId, resource, limitValue },
      update: { limitValue },
    });
  }

  /**
   * Consume package minutes first (FIFO by priority), return unpaid billable minutes.
   */
  async consumePackageMinutes(input: {
    organizationId: string;
    destination: string;
    billableMinutes: number;
    callId: string;
  }): Promise<{ packageMinutesUsed: number; walletMinutes: number }> {
    let remaining = Math.max(0, Math.ceil(input.billableMinutes));
    if (remaining <= 0) return { packageMinutesUsed: 0, walletMinutes: 0 };

    const digits = input.destination.replace(/[^\d]/g, "");
    const buckets = await prisma.packageMinuteBucket.findMany({
      where: {
        organizationId: input.organizationId,
        remainingMinutes: { gt: 0 },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    });

    let used = 0;
    for (const bucket of buckets) {
      if (remaining <= 0) break;
      const scope = bucket.destinationScope.trim();
      if (scope) {
        const prefixes = scope.split(",").map((s) => s.trim().replace(/^\+/, "")).filter(Boolean);
        if (prefixes.length && !prefixes.some((p) => digits.startsWith(p))) continue;
      }
      const take = Math.min(bucket.remainingMinutes, remaining);
      if (take <= 0) continue;
      await prisma.packageMinuteBucket.update({
        where: { id: bucket.id },
        data: { remainingMinutes: bucket.remainingMinutes - take },
      });
      await prisma.usageLedgerEntry
        .create({
          data: {
            organizationId: input.organizationId,
            kind: "PACKAGE_MINUTE",
            minutesDelta: -take,
            amountCents: 0,
            reference: input.callId,
            idempotencyKey: `pkg:${input.callId}:${bucket.id}`,
          },
        })
        .catch(() => undefined);
      used += take;
      remaining -= take;
    }

    return { packageMinutesUsed: used, walletMinutes: remaining };
  }

  async grantPackageMinutes(input: {
    organizationId: string;
    label: string;
    minutes: number;
    destinationScope?: string;
    priority?: number;
    expiresAt?: Date | null;
  }) {
    return prisma.packageMinuteBucket.create({
      data: {
        organizationId: input.organizationId,
        label: input.label,
        originalMinutes: input.minutes,
        remainingMinutes: input.minutes,
        destinationScope: input.destinationScope ?? "",
        priority: input.priority ?? 100,
        expiresAt: input.expiresAt ?? null,
      },
    });
  }
}
