import { Injectable } from "@nestjs/common";
import {
  evaluateEntitlements,
  getPlan,
  type Entitlements,
  type PlanCode,
  type SubscriptionStatus,
} from "@atlascall/billing";

/**
 * Stripe adapter scaffold.
 * Live Checkout requires STRIPE_SECRET_KEY — NOT VERIFIED without credentials.
 */
@Injectable()
export class BillingService {
  getCatalog() {
    return ["starter", "growth", "scale", "enterprise"].map((code) =>
      getPlan(code as PlanCode),
    );
  }

  entitlementsFor(input: {
    organizationId: string;
    planCode: PlanCode;
    status: SubscriptionStatus;
    seatsUsed: number;
    didsUsed: number;
    minutesUsed: number;
    manualSuspend?: boolean;
  }): Entitlements {
    return evaluateEntitlements(input);
  }

  assertCanDial(entitlements: Entitlements): void {
    if (!entitlements.dialingEnabled) {
      throw new Error(
        `BILLING_BLOCKED: ${entitlements.reasonsBlocked.join(",") || "unknown"}`,
      );
    }
  }

  stripeConfigured(): boolean {
    return Boolean(process.env.STRIPE_SECRET_KEY?.startsWith("sk_"));
  }
}
