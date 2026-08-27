import { describe, expect, it } from "vitest";
import {
  evaluateEntitlements,
  estimateMinutesFromSeconds,
  getPlan,
} from "./index.js";

describe("@atlascall/billing", () => {
  it("loads growth plan pricing in EUR cents", () => {
    expect(getPlan("growth").priceCents).toBe(19900);
    expect(getPlan("growth").includedDids).toBe(5);
  });

  it("blocks dialing when subscription unpaid", () => {
    const e = evaluateEntitlements({
      organizationId: "org_1",
      planCode: "starter",
      status: "unpaid",
      seatsUsed: 1,
      didsUsed: 0,
      minutesUsed: 0,
    });
    expect(e.dialingEnabled).toBe(false);
    expect(e.reasonsBlocked).toContain("SUBSCRIPTION_INACTIVE");
  });

  it("allows dialing on active plan under seat limit", () => {
    const e = evaluateEntitlements({
      organizationId: "org_1",
      planCode: "starter",
      status: "active",
      seatsUsed: 2,
      didsUsed: 1,
      minutesUsed: 10,
    });
    expect(e.dialingEnabled).toBe(true);
  });

  it("ceil-estimates minutes", () => {
    expect(estimateMinutesFromSeconds(1)).toBe(1);
    expect(estimateMinutesFromSeconds(61)).toBe(2);
  });
});
