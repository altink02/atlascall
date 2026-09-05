/** Subscription plans, entitlements, quotas, and usage metering (provider-agnostic). */

export type PlanCode = "starter" | "growth" | "scale" | "enterprise";

export type BillingInterval = "month" | "year";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "unpaid"
  | "incomplete";

export type BillingMode = "subscription" | "prepaid" | "pay_per_use" | "hybrid";

export type QuotaResource =
  | "admins"
  | "agents"
  | "managers"
  | "campaigns"
  | "concurrent_calls"
  | "dids"
  | "seats"
  | "calls_per_day"
  | "calls_per_month";

/** -1 means unlimited. */
export type PlanDefinition = {
  code: PlanCode;
  name: string;
  interval: BillingInterval;
  /** EUR cents */
  priceCents: number;
  includedSeats: number;
  includedDids: number;
  includedMinutes: number;
  maxAdmins: number;
  maxAgents: number;
  maxManagers: number;
  maxCampaigns: number;
  maxConcurrentCalls: number;
  maxCallsPerDay: number;
  maxCallsPerMonth: number;
  billingMode: BillingMode;
  overageEnabled: boolean;
  features: {
    webrtc: boolean;
    predictive: boolean;
    crmSync: boolean;
    apiAccess: boolean;
  };
};

export type Entitlements = {
  organizationId: string;
  planCode: PlanCode;
  status: SubscriptionStatus;
  seatsAllowed: number;
  didsAllowed: number;
  minutesIncluded: number;
  minutesUsed: number;
  dialingEnabled: boolean;
  reasonsBlocked: string[];
};

export type QuotaSnapshot = {
  resource: QuotaResource;
  limit: number;
  used: number;
  remaining: number | null;
  unlimited: boolean;
  source: "plan" | "override";
  softWarn: boolean;
};

export const DEFAULT_PLANS: readonly PlanDefinition[] = [
  {
    code: "starter",
    name: "Starter",
    interval: "month",
    priceCents: 7900,
    includedSeats: 3,
    includedDids: 1,
    includedMinutes: 500,
    maxAdmins: 1,
    maxAgents: 3,
    maxManagers: 1,
    maxCampaigns: 3,
    maxConcurrentCalls: 2,
    maxCallsPerDay: -1,
    maxCallsPerMonth: -1,
    billingMode: "hybrid",
    overageEnabled: true,
    features: {
      webrtc: true,
      predictive: false,
      crmSync: false,
      apiAccess: false,
    },
  },
  {
    code: "growth",
    name: "Growth",
    interval: "month",
    priceCents: 19900,
    includedSeats: 10,
    includedDids: 5,
    includedMinutes: 5000,
    maxAdmins: 3,
    maxAgents: 10,
    maxManagers: 3,
    maxCampaigns: 10,
    maxConcurrentCalls: 10,
    maxCallsPerDay: -1,
    maxCallsPerMonth: -1,
    billingMode: "hybrid",
    overageEnabled: true,
    features: {
      webrtc: true,
      predictive: false,
      crmSync: true,
      apiAccess: true,
    },
  },
  {
    code: "scale",
    name: "Scale",
    interval: "month",
    priceCents: 49900,
    includedSeats: 50,
    includedDids: 20,
    includedMinutes: 25000,
    maxAdmins: 10,
    maxAgents: 50,
    maxManagers: 10,
    maxCampaigns: 50,
    maxConcurrentCalls: 50,
    maxCallsPerDay: -1,
    maxCallsPerMonth: -1,
    billingMode: "hybrid",
    overageEnabled: true,
    features: {
      webrtc: true,
      predictive: true,
      crmSync: true,
      apiAccess: true,
    },
  },
  {
    code: "enterprise",
    name: "Enterprise",
    interval: "month",
    priceCents: 0,
    includedSeats: 0,
    includedDids: 0,
    includedMinutes: 0,
    maxAdmins: -1,
    maxAgents: -1,
    maxManagers: -1,
    maxCampaigns: -1,
    maxConcurrentCalls: -1,
    maxCallsPerDay: -1,
    maxCallsPerMonth: -1,
    billingMode: "hybrid",
    overageEnabled: true,
    features: {
      webrtc: true,
      predictive: true,
      crmSync: true,
      apiAccess: true,
    },
  },
] as const;

export function getPlan(code: PlanCode): PlanDefinition {
  const plan = DEFAULT_PLANS.find((p) => p.code === code);
  if (!plan) {
    throw new Error(`Unknown plan: ${code}`);
  }
  return plan;
}

export function planLimitFor(plan: PlanDefinition, resource: QuotaResource): number {
  switch (resource) {
    case "admins":
      return plan.maxAdmins;
    case "agents":
      return plan.maxAgents;
    case "managers":
      return plan.maxManagers;
    case "campaigns":
      return plan.maxCampaigns;
    case "concurrent_calls":
      return plan.maxConcurrentCalls;
    case "dids":
      return plan.includedDids || (plan.code === "enterprise" ? -1 : plan.includedDids);
    case "seats":
      return plan.includedSeats || (plan.code === "enterprise" ? -1 : plan.includedSeats);
    case "calls_per_day":
      return plan.maxCallsPerDay;
    case "calls_per_month":
      return plan.maxCallsPerMonth;
    default:
      return 0;
  }
}

export function resolveQuotaLimit(input: {
  plan: PlanDefinition;
  resource: QuotaResource;
  override?: number | null;
}): { limit: number; unlimited: boolean; source: "plan" | "override" } {
  if (input.override !== undefined && input.override !== null) {
    return {
      limit: input.override,
      unlimited: input.override < 0,
      source: "override",
    };
  }
  const limit = planLimitFor(input.plan, input.resource);
  // enterprise seats/dids of 0 in legacy catalog mean unlimited
  if (input.plan.code === "enterprise" && (input.resource === "seats" || input.resource === "dids")) {
    return { limit: -1, unlimited: true, source: "plan" };
  }
  return { limit, unlimited: limit < 0, source: "plan" };
}

export function buildQuotaSnapshot(input: {
  resource: QuotaResource;
  plan: PlanDefinition;
  used: number;
  override?: number | null;
  softWarnPct?: number;
}): QuotaSnapshot {
  const resolved = resolveQuotaLimit({
    plan: input.plan,
    resource: input.resource,
    ...(input.override !== undefined ? { override: input.override } : {}),
  });
  const remaining = resolved.unlimited ? null : Math.max(0, resolved.limit - input.used);
  const softWarnPct = input.softWarnPct ?? 80;
  const softWarn =
    !resolved.unlimited &&
    resolved.limit > 0 &&
    input.used / resolved.limit >= softWarnPct / 100;
  return {
    resource: input.resource,
    limit: resolved.limit,
    used: input.used,
    remaining,
    unlimited: resolved.unlimited,
    source: resolved.source,
    softWarn,
  };
}

export function assertQuotaAvailable(snapshot: QuotaSnapshot, label?: string): void {
  if (snapshot.unlimited) return;
  if (snapshot.used >= snapshot.limit) {
    const name = label ?? snapshot.resource;
    throw new Error(
      `QUOTA_EXCEEDED: ${name} limit reached (${snapshot.used}/${snapshot.limit}). Increase the plan limit or set a tenant override.`,
    );
  }
}

/**
 * Server-side entitlement gate. Never trust client plan claims.
 * Billing cannot override compliance — it only gates capacity/payment.
 */
export function evaluateEntitlements(input: {
  organizationId: string;
  planCode: PlanCode;
  status: SubscriptionStatus;
  seatsUsed: number;
  didsUsed: number;
  minutesUsed: number;
  manualSuspend?: boolean;
}): Entitlements {
  const plan = getPlan(input.planCode);
  const reasonsBlocked: string[] = [];

  if (input.manualSuspend) {
    reasonsBlocked.push("TENANT_SUSPENDED");
  }
  if (
    input.status === "canceled" ||
    input.status === "unpaid" ||
    input.status === "incomplete"
  ) {
    reasonsBlocked.push("SUBSCRIPTION_INACTIVE");
  }
  if (input.status === "past_due") {
    reasonsBlocked.push("SUBSCRIPTION_PAST_DUE");
  }
  if (plan.code !== "enterprise" && input.seatsUsed > plan.includedSeats) {
    reasonsBlocked.push("SEAT_LIMIT_EXCEEDED");
  }
  if (plan.code !== "enterprise" && input.didsUsed > plan.includedDids) {
    reasonsBlocked.push("DID_LIMIT_EXCEEDED");
  }

  const dialingEnabled =
    !input.manualSuspend &&
    (input.status === "active" ||
      input.status === "trialing" ||
      input.status === "past_due") &&
    !(plan.code !== "enterprise" && input.seatsUsed > plan.includedSeats);

  // past_due: allow dialing briefly but surface reason (grace); unpaid blocks
  const effectiveDialing =
    dialingEnabled && input.status !== "unpaid" && input.status !== "canceled";

  return {
    organizationId: input.organizationId,
    planCode: input.planCode,
    status: input.status,
    seatsAllowed: plan.includedSeats,
    didsAllowed: plan.includedDids,
    minutesIncluded: plan.includedMinutes,
    minutesUsed: input.minutesUsed,
    dialingEnabled: effectiveDialing,
    reasonsBlocked,
  };
}

/** Reserve minutes before dial; settle after hangup (LeadHunterOS-style). */
export type MinuteReservation = {
  reservationId: string;
  organizationId: string;
  estimatedMinutes: number;
  reservedAt: string;
};

export function estimateMinutesFromSeconds(seconds: number): number {
  if (seconds <= 0) return 0;
  return Math.ceil(seconds / 60);
}

export type RateQuote = {
  rateId: string | null;
  prefix: string;
  sellMilliCentsPerMinute: number;
  buyMilliCentsPerMinute: number;
  connectionFeeMilliCents: number;
  billingIncrementSec: number;
  minChargeMilliCents: number;
};

export type ChargeQuote = {
  billableSeconds: number;
  billableMinutes: number;
  chargeMilliCents: number;
  chargeCents: number;
  providerCostMilliCents: number;
  providerCostCents: number;
  rate: RateQuote;
};

/** Round duration up to billing increment. */
export function billableSeconds(durationSec: number, incrementSec: number): number {
  if (durationSec <= 0) return 0;
  const inc = Math.max(1, incrementSec);
  return Math.ceil(durationSec / inc) * inc;
}

export function quoteCallCharge(input: {
  durationSec: number;
  rate: RateQuote;
}): ChargeQuote {
  const billable = billableSeconds(input.durationSec, input.rate.billingIncrementSec);
  const minutes = billable / 60;
  let chargeMilli =
    input.rate.connectionFeeMilliCents +
    Math.ceil(minutes * input.rate.sellMilliCentsPerMinute);
  if (chargeMilli < input.rate.minChargeMilliCents) {
    chargeMilli = input.rate.minChargeMilliCents;
  }
  let costMilli =
    input.rate.connectionFeeMilliCents +
    Math.ceil(minutes * input.rate.buyMilliCentsPerMinute);
  return {
    billableSeconds: billable,
    billableMinutes: minutes,
    chargeMilliCents: chargeMilli,
    chargeCents: Math.ceil(chargeMilli / 1000),
    providerCostMilliCents: costMilli,
    providerCostCents: Math.ceil(costMilli / 1000),
    rate: input.rate,
  };
}

/** Longest-prefix match against E.164 (digits only / with +). */
export function matchDestinationRate<T extends { prefix: string }>(
  destination: string,
  rates: T[],
): T | null {
  const digits = destination.replace(/[^\d+]/g, "");
  const normalized = digits.startsWith("+") ? digits.slice(1) : digits;
  let best: T | null = null;
  let bestLen = -1;
  for (const rate of rates) {
    const p = rate.prefix.replace(/[^\d+]/g, "");
    const pref = p.startsWith("+") ? p.slice(1) : p;
    if (pref === "" || pref === "+") {
      if (bestLen < 0) {
        best = rate;
        bestLen = 0;
      }
      continue;
    }
    if (normalized.startsWith(pref) && pref.length > bestLen) {
      best = rate;
      bestLen = pref.length;
    }
  }
  return best;
}

export function roleToQuotaResource(
  role: "TENANT_ADMIN" | "SUPERVISOR" | "AGENT" | string,
): QuotaResource | null {
  if (role === "TENANT_ADMIN") return "admins";
  if (role === "SUPERVISOR") return "managers";
  if (role === "AGENT") return "agents";
  return null;
}
