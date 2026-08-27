import { describe, expect, it } from "vitest";
import { BillingService } from "./billing.service.js";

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
});
