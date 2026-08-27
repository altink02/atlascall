import { describe, expect, it } from "vitest";
import { evaluateOutboundEligibility } from "@atlascall/compliance";
import { MockTelephonyProvider } from "@atlascall/telephony";

describe("api foundation wiring", () => {
  it("blocks outbound when consent unknown (fail-closed)", () => {
    const result = evaluateOutboundEligibility({
      now: new Date("2026-08-27T12:00:00Z"),
      country: "FR",
      e164Number: "+33123456789",
      campaignEnabled: true,
      attemptCount: 0,
      maxAttempts: 3,
      suppressed: false,
      suppressionAvailable: true,
      complianceStoreAvailable: true,
      consentRequired: true,
      consent: { status: "unknown", evidencePresent: false },
      agentAuthorized: true,
      telephonyHealthy: true,
      telephonyHealthKnown: true,
      withinCallingHours: true,
      callingHoursKnown: true,
      failClosed: true,
    });
    expect(result.decision).toBe("BLOCKED");
    expect(result.reasons).toContain("CONSENT_STATUS_UNKNOWN");
  });

  it("mock telephony is healthy when connected", async () => {
    const provider = new MockTelephonyProvider();
    await provider.connect();
    const health = await provider.healthCheck();
    expect(health.status).toBe("healthy");
    await provider.disconnect();
  });
});
