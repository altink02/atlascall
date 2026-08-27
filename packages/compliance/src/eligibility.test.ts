import { describe, expect, it } from "vitest";
import { evaluateOutboundEligibility } from "../src/eligibility.js";

const base = {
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
  consent: {
    status: "granted" as const,
    expiresAt: "2027-01-01T00:00:00Z",
    evidencePresent: true,
  },
  agentAuthorized: true,
  telephonyHealthy: true,
  telephonyHealthKnown: true,
  withinCallingHours: true,
  callingHoursKnown: true,
  failClosed: true,
};

describe("evaluateOutboundEligibility", () => {
  it("allows a fully eligible French lead", () => {
    const result = evaluateOutboundEligibility(base);
    expect(result.decision).toBe("ALLOWED");
    expect(result.reasons).toEqual([]);
  });

  it("blocks suppressed numbers", () => {
    const result = evaluateOutboundEligibility({ ...base, suppressed: true });
    expect(result.decision).toBe("BLOCKED");
    expect(result.reasons).toContain("SUPPRESSION_LIST");
  });

  it("blocks when consent is missing", () => {
    const result = evaluateOutboundEligibility({
      ...base,
      consent: {
        status: "missing",
        evidencePresent: false,
      },
    });
    expect(result.decision).toBe("BLOCKED");
    expect(result.reasons).toContain("MISSING_REQUIRED_CONSENT");
  });

  it("blocks when compliance store is unavailable (fail-closed)", () => {
    const result = evaluateOutboundEligibility({
      ...base,
      complianceStoreAvailable: false,
    });
    expect(result.decision).toBe("BLOCKED");
    expect(result.reasons).toContain("COMPLIANCE_STORE_UNAVAILABLE");
  });

  it("blocks when telephony health is unknown", () => {
    const result = evaluateOutboundEligibility({
      ...base,
      telephonyHealthKnown: false,
      telephonyHealthy: false,
    });
    expect(result.decision).toBe("BLOCKED");
    expect(result.reasons).toContain("TELEPHONY_HEALTH_UNKNOWN");
  });

  it("blocks invalid numbers", () => {
    const result = evaluateOutboundEligibility({
      ...base,
      e164Number: "0123456789",
    });
    expect(result.decision).toBe("BLOCKED");
    expect(result.reasons).toContain("INVALID_NUMBER");
  });
});
