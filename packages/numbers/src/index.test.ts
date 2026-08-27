import { describe, expect, it } from "vitest";
import {
  MockNumberProvider,
  assertOutboundCliAllowed,
} from "./index.js";

describe("@atlascall/numbers", () => {
  it("searches available FR geographic DIDs", async () => {
    const provider = new MockNumberProvider();
    const list = await provider.search({ country: "FR", kind: "geographic" });
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]?.e164.startsWith("+33")).toBe(true);
  });

  it("purchases and assigns a DID to an organization", async () => {
    const provider = new MockNumberProvider();
    const [candidate] = await provider.search({ country: "FR", limit: 1 });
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
