import { describe, expect, it } from "vitest";
import { MockTelephonyProvider } from "../src/mock-provider.js";

describe("MockTelephonyProvider", () => {
  it("places a call when healthy", async () => {
    const provider = new MockTelephonyProvider();
    await provider.connect();
    provider.setNextOutcome("answered");

    const result = await provider.placeCall({
      idempotencyKey: "idem-1",
      callId: "call-1",
      leadId: "lead-1",
      campaignId: "camp-1",
      agentId: "agent-1",
      toNumber: "+33123456789",
      fromNumber: "+33987654321",
    });

    expect(result.status).toBe("answered");
    expect(result.providerCallId).toBe("mock-call-1");
  });

  it("is idempotent for the same idempotency key", async () => {
    const provider = new MockTelephonyProvider();
    await provider.connect();

    const input = {
      idempotencyKey: "idem-dup",
      callId: "call-2",
      leadId: "lead-1",
      campaignId: "camp-1",
      agentId: "agent-1",
      toNumber: "+33123456789",
      fromNumber: "+33987654321",
    } as const;

    const a = await provider.placeCall(input);
    const b = await provider.placeCall(input);
    expect(a).toEqual(b);
  });

  it("refuses calls when unhealthy (fail-safe)", async () => {
    const provider = new MockTelephonyProvider();
    await provider.connect();
    provider.setHealthy(false);

    await expect(
      provider.placeCall({
        idempotencyKey: "idem-3",
        callId: "call-3",
        leadId: "lead-1",
        campaignId: "camp-1",
        agentId: "agent-1",
        toNumber: "+33123456789",
        fromNumber: "+33987654321",
      }),
    ).rejects.toThrow(/TELEPHONY_UNHEALTHY/);
  });

  it("reports unknown health when not connected", async () => {
    const provider = new MockTelephonyProvider();
    const health = await provider.healthCheck();
    expect(health.status).toBe("unknown");
  });
});
