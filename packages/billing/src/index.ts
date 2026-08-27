/** Subscription plans, entitlements, and usage metering (provider-agnostic). */

export type PlanCode = "starter" | "growth" | "scale" | "enterprise";

export type BillingInterval = "month" | "year";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "unpaid"
  | "incomplete";

export type PlanDefinition = {
  code: PlanCode;
  name: string;
  interval: BillingInterval;
  /** EUR cents */
  priceCents: number;
  includedSeats: number;
  includedDids: number;
  includedMinutes: number;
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

export const DEFAULT_PLANS: readonly PlanDefinition[] = [
  {
    code: "starter",
    name: "Starter",
    interval: "month",
    priceCents: 7900,
    includedSeats: 3,
    includedDids: 1,
    includedMinutes: 500,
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
