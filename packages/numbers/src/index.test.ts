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

  it("normalizes E.164 for wholesale attach", async () => {
    const { normalizeDidE164, inferDidMeta, createNumberProvider } = await import("./index.js");
    expect(normalizeDidE164("+33 1 70 00 00 01")).toBe("+33170000001");
    expect(inferDidMeta("+33612345678").kind).toBe("mobile");
    const wholesale = createNumberProvider({ type: "wholesale" });
    expect(wholesale.name).toBe("wholesale");
    await expect(
      wholesale.purchase({ providerNumberId: "x", organizationId: "o" }),
    ).rejects.toThrow(/USE_ATTACH/);
  });

  it("builds OVH provider from factory", async () => {
    const { createNumberProvider, OvhNumberProvider } = await import("./index.js");
    const ovh = createNumberProvider({
      type: "ovh",
      ovh: {
        appKey: "ak",
        appSecret: "as",
        consumerKey: "ck",
        endpoint: "ovh-eu",
        billingAccount: "ba-test",
      },
    });
    expect(ovh).toBeInstanceOf(OvhNumberProvider);
    expect(ovh.name).toBe("ovh");
  });
});
