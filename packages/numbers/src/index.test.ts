import { describe, expect, it } from "vitest";
import {
  DEMO_PAID_E164,
  DEMO_ORG_ID,
  MockNumberProvider,
  assertOutboundCliAllowed,
} from "./index.js";

describe("@atlascall/numbers", () => {
  it("includes paid demo number as assigned for tour", async () => {
    const provider = new MockNumberProvider();
    const assigned = await provider.listAssigned(DEMO_ORG_ID);
    expect(assigned.some((n) => n.e164 === DEMO_PAID_E164 && n.demoPaid)).toBe(
      true,
    );
    assertOutboundCliAllowed(assigned[0]!);
  });

  it("searches available FR geographic DIDs", async () => {
    const provider = new MockNumberProvider();
    const list = await provider.search({ country: "FR", kind: "geographic" });
    expect(list.length).toBeGreaterThan(0);
    expect(list.some((n) => n.e164.startsWith("+33"))).toBe(true);
  });

  it("purchases and assigns a DID to an organization", async () => {
    const provider = new MockNumberProvider();
    const candidates = await provider.search({ country: "FR", limit: 10 });
    const candidate = candidates.find((n) => !n.demoPaid && n.status === "available");
    expect(candidate).toBeDefined();
    const result = await provider.purchase({
      providerNumberId: candidate!.id,
      organizationId: "org_demo",
    });
    expect(result.did.status).toBe("assigned");
    expect(result.did.organizationId).toBe("org_demo");
    assertOutboundCliAllowed(result.did);
  });

  it("refuses mobile CLI by default", () => {
    expect(() =>
      assertOutboundCliAllowed({
        id: "m1",
        e164: "+33600000000",
        country: "FR",
        kind: "mobile",
        status: "assigned",
        monthlyPriceCents: 900,
        provider: "mock",
      }),
    ).toThrow(/MOBILE_CLI_RESTRICTED/);
  });
});
