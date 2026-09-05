import { Injectable, BadRequestException } from "@nestjs/common";
import {
  evaluateEntitlements,
  getPlan,
  type Entitlements,
  type PlanCode,
  type SubscriptionStatus,
} from "@atlascall/billing";
import { PrismaClient } from "@prisma/client";
import { createHmac, timingSafeEqual } from "node:crypto";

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
    const provider = (
      process.env.SIP_PROVIDER ??
      process.env.TELEPHONY_PROVIDER ??
      "mock"
    ).toLowerCase();
    if (provider === "twilio") {
      return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
    }
    if (provider === "telnyx") {
      return Boolean(process.env.TELNYX_API_KEY);
    }
    if (provider === "commpeak") {
      return Boolean(process.env.SIP_USERNAME && process.env.SIP_PASSWORD);
    }
    return false;
  }

  async orgStatus(organizationId: string | null) {
    if (!organizationId) {
      return { plan: null, stripeConfigured: this.stripeConfigured(), telephonyConfigured: this.telephonyConfigured() };
    }
    const [org, sub, wallet, packages, overrides] = await Promise.all([
      prisma.organization.findUnique({ where: { id: organizationId } }),
      prisma.subscription.findUnique({ where: { organizationId } }),
      prisma.wallet.findUnique({ where: { organizationId } }),
      prisma.packageMinuteBucket.findMany({
        where: { organizationId },
        orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
      }),
      prisma.tenantQuotaOverride.findMany({ where: { organizationId } }),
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

    const { EntitlementService } = await import("./entitlement.service.js");
    const quotas = await new EntitlementService().listQuotas(organizationId);

    const roleCounts = await prisma.user.groupBy({
      by: ["role"],
      where: { organizationId, active: true },
      _count: true,
    });

    return {
      organizationId,
      organizationName: org?.name ?? null,
      billingMode: org?.billingMode ?? "hybrid",
      currency: org?.currency ?? "EUR",
      plan: sub?.planCode ?? null,
      status: sub?.status ?? null,
      seatsUsed: sub?.seatsUsed ?? 0,
      didsUsed: sub?.didsUsed ?? 0,
      minutesUsed: sub?.minutesUsed ?? 0,
      minutesIncluded: entitlements?.minutesIncluded ?? 0,
      entitlements,
      quotas,
      quotaOverrides: overrides,
      roleCounts: Object.fromEntries(roleCounts.map((r) => [r.role, r._count])),
      wallet: wallet
        ? {
            balanceCents: wallet.balanceCents,
            reservedCents: wallet.reservedCents,
            availableCents: wallet.balanceCents - wallet.reservedCents,
            currency: wallet.currency,
            status: wallet.status,
            lowBalance: wallet.balanceCents <= (org?.lowBalanceThresholdCents ?? 0),
            minBalanceCents: org?.minBalanceCents ?? 0,
            lowBalanceThresholdCents: org?.lowBalanceThresholdCents ?? 0,
          }
        : null,
      packages: packages.map((p) => ({
        id: p.id,
        label: p.label,
        remainingMinutes: p.remainingMinutes,
        originalMinutes: p.originalMinutes,
        destinationScope: p.destinationScope,
        priority: p.priority,
        expiresAt: p.expiresAt,
      })),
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

  /** Increment billable minutes after completed talk time. */
  async recordMinutesUsed(organizationId: string, durationSec: number): Promise<void> {
    if (durationSec <= 0) return;
    const minutes = Math.max(1, Math.ceil(durationSec / 60));
    await prisma.subscription.updateMany({
      where: { organizationId },
      data: { minutesUsed: { increment: minutes } },
    });
  }

  verifyStripeSignature(payload: Buffer, signatureHeader: string): boolean {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) return process.env.NODE_ENV !== 'production';

    const parts = signatureHeader.split(',').reduce<Record<string, string>>((acc, part) => {
      const [k, v] = part.split('=');
      if (k && v) acc[k] = v;
      return acc;
    }, {});
    const timestamp = parts.t;
    const sig = parts.v1;
    if (!timestamp || !sig) return false;

    const ts = Number.parseInt(timestamp, 10);
    if (!Number.isFinite(ts) || Math.abs(Math.floor(Date.now() / 1000) - ts) > 300) {
      return false;
    }

    const signed = `${timestamp}.${payload.toString('utf8')}`;
    const expected = createHmac('sha256', secret).update(signed).digest('hex');
    try {
      return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string) {
    if (!this.verifyStripeSignature(rawBody, signature)) {
      throw new BadRequestException({ code: 'INVALID_SIGNATURE', message: 'Stripe signature verification failed' });
    }

    const event = JSON.parse(rawBody.toString('utf8')) as {
      type: string;
      data: { object: Record<string, unknown> };
    };

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const orgId = session.metadata as { organizationId?: string; planCode?: string } | undefined;
        const organizationId = orgId?.organizationId;
        const planCode = (orgId?.planCode ?? 'growth') as PlanCode;
        if (organizationId) {
          await prisma.subscription.upsert({
            where: { organizationId },
            create: {
              organizationId,
              planCode,
              status: 'active',
              seatsUsed: 0,
              didsUsed: 0,
              minutesUsed: 0,
            },
            update: { planCode, status: 'active' },
          });
        }
        return { type: event.type, synced: Boolean(organizationId) };
      }
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object as { metadata?: { organizationId?: string }; status?: string };
        const organizationId = sub.metadata?.organizationId;
        if (organizationId) {
          const status = (sub.status ?? 'canceled') as SubscriptionStatus;
          await prisma.subscription.updateMany({
            where: { organizationId },
            data: { status },
          });
        }
        return { type: event.type, synced: Boolean(organizationId) };
      }
      default:
        return { type: event.type, synced: false };
    }
  }
}
