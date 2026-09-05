import { describe, expect, it } from "vitest";
import {
  assertQuotaAvailable,
  buildQuotaSnapshot,
  getPlan,
  matchDestinationRate,
  quoteCallCharge,
  roleToQuotaResource,
} from "./index.js";

describe("@atlascall/billing quotas", () => {
  it("blocks agent create when at plan limit", () => {
    const plan = getPlan("starter");
    const snap = buildQuotaSnapshot({
      resource: "agents",
      plan,
      used: 3,
    });
    expect(snap.remaining).toBe(0);
    expect(() => assertQuotaAvailable(snap, "agents")).toThrow(/QUOTA_EXCEEDED/);
  });

  it("honors tenant override above plan", () => {
    const plan = getPlan("starter");
    const snap = buildQuotaSnapshot({
      resource: "agents",
      plan,
      used: 3,
      override: 25,
    });
    expect(snap.limit).toBe(25);
    expect(snap.source).toBe("override");
    expect(() => assertQuotaAvailable(snap)).not.toThrow();
  });

  it("treats -1 as unlimited", () => {
    const plan = getPlan("enterprise");
    const snap = buildQuotaSnapshot({ resource: "agents", plan, used: 9999 });
    expect(snap.unlimited).toBe(true);
    expect(() => assertQuotaAvailable(snap)).not.toThrow();
  });

  it("maps roles to quota resources", () => {
    expect(roleToQuotaResource("AGENT")).toBe("agents");
    expect(roleToQuotaResource("TENANT_ADMIN")).toBe("admins");
    expect(roleToQuotaResource("SUPERVISOR")).toBe("managers");
  });
});

describe("@atlascall/billing rating", () => {
  it("matches longest prefix", () => {
    const rates = [
      { id: "a", prefix: "33", sellMilliCentsPerMinute: 1000 },
      { id: "b", prefix: "336", sellMilliCentsPerMinute: 5000 },
      { id: "c", prefix: "+", sellMilliCentsPerMinute: 9999 },
    ];
    expect(matchDestinationRate("+33612345678", rates)?.id).toBe("b");
    expect(matchDestinationRate("+33123456789", rates)?.id).toBe("a");
  });

  it("quotes FR mobile style charge for 3m12s", () => {
    const quote = quoteCallCharge({
      durationSec: 192,
      rate: {
        rateId: "rate_fr_mobile",
        prefix: "336",
        sellMilliCentsPerMinute: 5000, // €0.05/min
        buyMilliCentsPerMinute: 3500,
        connectionFeeMilliCents: 0,
        billingIncrementSec: 60,
        minChargeMilliCents: 0,
      },
    });
    // ceil(192/60)=4 minutes * 5000 = 20000 milli-cents = 20 cents
    expect(quote.billableMinutes).toBe(4);
    expect(quote.chargeCents).toBe(20);
  });
});
