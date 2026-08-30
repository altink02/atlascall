import { Injectable, BadRequestException } from "@nestjs/common";
import {
  evaluateEntitlements,
  getPlan,
  type Entitlements,
  type PlanCode,
  type SubscriptionStatus,
} from "@atlascall/billing";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Stripe adapter — live Checkout when STRIPE_SECRET_KEY is set.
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

  telephonyConfigured(): boolean {
    const provider = process.env.TELEPHONY_PROVIDER ?? "mock";
    if (provider === "twilio") {
      return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
    }
    if (provider === "telnyx") {
      return Boolean(process.env.TELNYX_API_KEY);
    }
    return false;
  }

  async orgStatus(organizationId: string | null) {
    if (!organizationId) {
      return { plan: null, stripeConfigured: this.stripeConfigured(), telephonyConfigured: this.telephonyConfigured() };
    }
    const [org, sub] = await Promise.all([
      prisma.organization.findUnique({ where: { id: organizationId } }),
      prisma.subscription.findUnique({ where: { organizationId } }),
    ]);
    const entitlements = sub
      ? this.entitlementsFor({
          organizationId,
          planCode: sub.planCode,
          status: sub.status,
          seatsUsed: sub.seatsUsed,
          didsUsed: sub.didsUsed,
          minutesUsed: sub.minutesUsed,
          manualSuspend: org?.manualSuspend ?? false,
        })
      : null;

    return {
      plan: sub?.planCode ?? null,
      status: sub?.status ?? null,
      entitlements,
      stripeConfigured: this.stripeConfigured(),
      telephonyConfigured: this.telephonyConfigured(),
      telephonyProvider: process.env.TELEPHONY_PROVIDER ?? "mock",
    };
  }

  async createCheckoutSession(
    organizationId: string | null,
    email: string,
    body: { planCode: string; successUrl?: string; cancelUrl?: string },
  ) {
    if (!this.stripeConfigured()) {
      throw new BadRequestException({
        code: "STRIPE_NOT_CONFIGURED",
        message: "Add STRIPE_SECRET_KEY and STRIPE_PRICE_* env vars to enable checkout",
      });
    }
    if (!organizationId) {
      throw new BadRequestException({ code: "NO_ORG", message: "Organization required" });
    }

    const plan = getPlan(body.planCode as PlanCode);
    const priceId = process.env[`STRIPE_PRICE_${body.planCode.toUpperCase()}`];

    if (!priceId) {
      throw new BadRequestException({
        code: "NO_PRICE",
        message: `Set STRIPE_PRICE_${body.planCode.toUpperCase()} for plan ${body.planCode}`,
      });
    }

    const params = new URLSearchParams({
      mode: "subscription",
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      customer_email: email,
      success_url: body.successUrl ?? `${process.env.WEB_URL ?? "http://localhost:3000"}/app/billing?success=1`,
      cancel_url: body.cancelUrl ?? `${process.env.WEB_URL ?? "http://localhost:3000"}/app/billing?cancel=1`,
      "metadata[organizationId]": organizationId,
      "metadata[planCode]": body.planCode,
    });

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params,
    });

    if (!res.ok) {
      const err = await res.text();
      throw new BadRequestException({ code: "STRIPE_ERROR", message: err.slice(0, 300) });
    }

    const session = (await res.json()) as { id: string; url: string };
    return { sessionId: session.id, url: session.url };
  }
}
