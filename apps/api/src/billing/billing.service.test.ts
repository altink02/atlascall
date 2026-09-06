import { describe, expect, it } from "vitest";
import {
  BillingService,
  isAllowedWalletTopupAmount,
  WALLET_TOPUP_AMOUNTS_CENTS,
} from "./billing.service.js";

describe("BillingService", () => {
  const billing = new BillingService();

  it("exposes EUR plan catalog", () => {
    const plans = billing.getCatalog();
    expect(plans.some((p) => p.code === "growth")).toBe(true);
  });

  it("blocks dial when unpaid", () => {
    const e = billing.entitlementsFor({
      organizationId: "o1",
      planCode: "starter",
      status: "unpaid",
      seatsUsed: 1,
      didsUsed: 0,
      minutesUsed: 0,
    });
    expect(() => billing.assertCanDial(e)).toThrow(/BILLING_BLOCKED/);
  });

  it("allows fixed wallet top-up amounts only", () => {
    expect(WALLET_TOPUP_AMOUNTS_CENTS).toContain(5000);
    expect(isAllowedWalletTopupAmount(5000)).toBe(true);
    expect(isAllowedWalletTopupAmount(1234)).toBe(false);
  });

  it("rejects wallet top-up checkout when Stripe is not configured", async () => {
    const prev = process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    try {
      await expect(
        billing.createWalletTopupCheckout("org1", "a@b.c", { amountCents: 5000 }),
      ).rejects.toMatchObject({ response: { code: "STRIPE_NOT_CONFIGURED" } });
    } finally {
      if (prev !== undefined) process.env.STRIPE_SECRET_KEY = prev;
    }
  });

  it("rejects disallowed wallet top-up amounts when Stripe is configured", async () => {
    const prev = process.env.STRIPE_SECRET_KEY;
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    try {
      await expect(
        billing.createWalletTopupCheckout("org1", "a@b.c", { amountCents: 999 }),
      ).rejects.toMatchObject({ response: { code: "INVALID_AMOUNT" } });
    } finally {
      if (prev !== undefined) process.env.STRIPE_SECRET_KEY = prev;
      else delete process.env.STRIPE_SECRET_KEY;
    }
  });

  it("queues wallet_topup checkout for platform approval (no auto credit)", async () => {
    const marked: Array<Record<string, unknown>> = [];
    const approvals = {
      markPaidAwaitingApproval: async (input: Record<string, unknown>) => {
        marked.push(input);
        return { id: "req1", status: "awaiting_approval" };
      },
    };
    const svc = new BillingService(undefined, approvals as never);
    const prevSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const prevEnv = process.env.NODE_ENV;
    delete process.env.STRIPE_WEBHOOK_SECRET;
    process.env.NODE_ENV = "test";
    try {
      const payload = Buffer.from(
        JSON.stringify({
          type: "checkout.session.completed",
          data: {
            object: {
              id: "cs_test_wallet_1",
              payment_status: "paid",
              amount_total: 5000,
              currency: "eur",
              metadata: {
                kind: "wallet_topup",
                organizationId: "org_demo",
                amountCents: "5000",
                actorUserId: "user_1",
              },
            },
          },
        }),
      );
      const result = await svc.handleStripeWebhook(payload, "");
      expect(result).toMatchObject({
        synced: true,
        kind: "wallet_topup",
        awaitingApproval: true,
        amountCents: 5000,
      });
      expect(marked).toHaveLength(1);
      expect(marked[0]).toMatchObject({
        organizationId: "org_demo",
        amountCents: 5000,
        stripeSessionId: "cs_test_wallet_1",
        kind: "wallet_topup",
      });
    } finally {
      if (prevSecret !== undefined) process.env.STRIPE_WEBHOOK_SECRET = prevSecret;
      process.env.NODE_ENV = prevEnv;
    }
  });
});
