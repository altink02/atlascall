import { BadRequestException, Inject, Injectable, Optional } from "@nestjs/common";
import {
  evaluateEntitlements,
  getPlan,
  type Entitlements,
  type PlanCode,
  type SubscriptionStatus,
} from "@atlascall/billing";
import { PrismaClient } from "@prisma/client";
import { createHmac, timingSafeEqual } from "node:crypto";
import { WalletService } from "../wallet/wallet.service.js";
import { BillingApprovalService } from "./billing-approval.service.js";
import { isAllowedWalletTopupAmount, WALLET_TOPUP_AMOUNTS_CENTS } from "./billing-amounts.js";

const prisma = new PrismaClient();

export { isAllowedWalletTopupAmount, WALLET_TOPUP_AMOUNTS_CENTS } from "./billing-amounts.js";

/**
 * Stripe adapter — live Checkout when STRIPE_SECRET_KEY is set.
 */
@Injectable()
export class BillingService {
  constructor(
    @Optional() @Inject(WalletService) private readonly wallets?: WalletService,
    @Optional() @Inject(BillingApprovalService) private readonly approvals?: BillingApprovalService,
  ) {}

  getCatalog() {
    return ["starter", "growth", "scale", "enterprise"].map((code) =>
      getPlan(code as PlanCode),
    );
  }

  walletTopupAmounts() {
    return [...WALLET_TOPUP_AMOUNTS_CENTS];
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
      return {
        plan: null,
        stripeConfigured: this.stripeConfigured(),
        telephonyConfigured: this.telephonyConfigured(),
        walletTopupAmountsCents: this.walletTopupAmounts(),
      };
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
      walletTopupAmountsCents: this.walletTopupAmounts(),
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

    const webBase = process.env.WEB_URL ?? process.env.APP_URL ?? "http://localhost:3000";
    const params = new URLSearchParams({
      mode: "subscription",
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      customer_email: email,
      success_url: body.successUrl ?? `${webBase}/app/billing?success=1`,
      cancel_url: body.cancelUrl ?? `${webBase}/app/billing?cancel=1`,
      "metadata[organizationId]": organizationId,
      "metadata[planCode]": body.planCode,
      "metadata[kind]": "plan_subscription",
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
    return { sessionId: session.id, url: session.url, plan: plan.code };
  }

  /**
   * One-time payment Checkout. Payment queues platform approval — never auto-credits wallet.
   */
  async createWalletTopupCheckout(
    organizationId: string | null,
    email: string,
    body: { amountCents: number; successUrl?: string; cancelUrl?: string; actorUserId?: string },
  ) {
    if (!this.stripeConfigured()) {
      throw new BadRequestException({
        code: "STRIPE_NOT_CONFIGURED",
        message: "Add STRIPE_SECRET_KEY to enable wallet top-up checkout",
      });
    }
    if (!organizationId) {
      throw new BadRequestException({ code: "NO_ORG", message: "Organization required" });
    }
    if (!isAllowedWalletTopupAmount(body.amountCents)) {
      throw new BadRequestException({
        code: "INVALID_AMOUNT",
        message: `Amount must be one of: ${WALLET_TOPUP_AMOUNTS_CENTS.join(", ")} cents`,
      });
    }

    if (this.approvals) {
      await this.approvals.requestWalletTopup({
        organizationId,
        amountCents: body.amountCents,
        ...(body.actorUserId ? { requestedById: body.actorUserId } : {}),
        note: "Stripe checkout started",
      });
    }

    const euros = (body.amountCents / 100).toFixed(2);
    const webBase = process.env.WEB_URL ?? process.env.APP_URL ?? "http://localhost:3000";
    const params = new URLSearchParams({
      mode: "payment",
      "line_items[0][price_data][currency]": "eur",
      "line_items[0][price_data][unit_amount]": String(body.amountCents),
      "line_items[0][price_data][product_data][name]": `AtlasCall wallet top-up (€${euros})`,
      "line_items[0][quantity]": "1",
      customer_email: email,
      success_url: body.successUrl ?? `${webBase}/app/billing?topup=paid`,
      cancel_url: body.cancelUrl ?? `${webBase}/app/billing?topup_cancel=1`,
      "metadata[kind]": "wallet_topup",
      "metadata[organizationId]": organizationId,
      "metadata[amountCents]": String(body.amountCents),
      "metadata[actorUserId]": body.actorUserId ?? "",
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
    return {
      sessionId: session.id,
      url: session.url,
      amountCents: body.amountCents,
      requiresPlatformApproval: true,
    };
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
    if (!secret) return process.env.NODE_ENV !== "production";

    const parts = signatureHeader.split(",").reduce<Record<string, string>>((acc, part) => {
      const [k, v] = part.split("=");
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

    const signed = `${timestamp}.${payload.toString("utf8")}`;
    const expected = createHmac("sha256", secret).update(signed).digest("hex");
    try {
      return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string) {
    if (!this.verifyStripeSignature(rawBody, signature)) {
      throw new BadRequestException({
        code: "INVALID_SIGNATURE",
        message: "Stripe signature verification failed",
      });
    }

    const event = JSON.parse(rawBody.toString("utf8")) as {
      type: string;
      data: { object: Record<string, unknown> };
    };

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const metadata = (session.metadata ?? {}) as {
          organizationId?: string;
          planCode?: string;
          kind?: string;
          amountCents?: string;
          actorUserId?: string;
        };
        const organizationId = metadata.organizationId;
        const sessionId = typeof session.id === "string" ? session.id : "";

        if (metadata.kind === "wallet_topup") {
          if (!organizationId || !sessionId) {
            return { type: event.type, synced: false, kind: "wallet_topup", reason: "missing_meta" };
          }
          const paymentStatus = session.payment_status;
          if (paymentStatus && paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
            return { type: event.type, synced: false, kind: "wallet_topup", reason: "unpaid" };
          }
          const amountTotal =
            typeof session.amount_total === "number"
              ? session.amount_total
              : Number.parseInt(String(metadata.amountCents ?? "0"), 10);
          if (!Number.isInteger(amountTotal) || amountTotal <= 0) {
            return { type: event.type, synced: false, kind: "wallet_topup", reason: "bad_amount" };
          }
          if (!this.approvals) {
            throw new BadRequestException({
              code: "APPROVALS_UNAVAILABLE",
              message: "Billing approval service not wired",
            });
          }
          // Never auto-credit — platform must approve.
          await this.approvals.markPaidAwaitingApproval({
            stripeSessionId: sessionId,
            organizationId,
            kind: "wallet_topup",
            amountCents: amountTotal,
            requestedById: metadata.actorUserId || null,
          });
          return {
            type: event.type,
            synced: true,
            kind: "wallet_topup",
            amountCents: amountTotal,
            awaitingApproval: true,
          };
        }

        // Plan checkout — queue for platform approval (do not auto-activate).
        const planCode = (metadata.planCode ?? "growth") as PlanCode;
        if (organizationId && (metadata.kind === "plan_subscription" || metadata.planCode)) {
          if (!sessionId) {
            return { type: event.type, synced: false, kind: "plan_subscription", reason: "missing_session" };
          }
          if (!this.approvals) {
            throw new BadRequestException({
              code: "APPROVALS_UNAVAILABLE",
              message: "Billing approval service not wired",
            });
          }
          await this.approvals.markPaidAwaitingApproval({
            stripeSessionId: sessionId,
            organizationId,
            kind: "plan_change",
            planCode,
            requestedById: metadata.actorUserId || null,
          });
          return {
            type: event.type,
            synced: true,
            kind: "plan_subscription",
            awaitingApproval: true,
          };
        }
        return { type: event.type, synced: false, kind: "unknown_checkout" };
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as {
          metadata?: { organizationId?: string };
          status?: string;
        };
        const organizationId = sub.metadata?.organizationId;
        if (organizationId) {
          const status = (sub.status ?? "canceled") as SubscriptionStatus;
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
