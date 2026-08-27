export type EligibilityDecision = "ALLOWED" | "BLOCKED";

export type BlockReason =
  | "SUPPRESSION_LIST"
  | "OUTSIDE_CALLING_HOURS"
  | "MISSING_REQUIRED_CONSENT"
  | "CONSENT_EXPIRED"
  | "CONSENT_STATUS_UNKNOWN"
  | "CAMPAIGN_DISABLED"
  | "ATTEMPT_LIMIT_REACHED"
  | "INVALID_NUMBER"
  | "AGENT_NOT_AUTHORIZED"
  | "NO_TELEPHONY"
  | "TELEPHONY_HEALTH_UNKNOWN"
  | "COUNTRY_NOT_ALLOWED"
  | "COMPLIANCE_STORE_UNAVAILABLE";

export type ConsentSnapshot = {
  /** When null/undefined and required → block if fail-closed */
  status: "granted" | "withdrawn" | "missing" | "unknown";
  expiresAt?: string | null;
  evidencePresent: boolean;
};

export type EligibilityInput = {
  now: Date;
  country: string;
  e164Number: string | null;
  campaignEnabled: boolean;
  attemptCount: number;
  maxAttempts: number;
  suppressed: boolean;
  /** When suppression data cannot be loaded */
  suppressionAvailable: boolean;
  /** When consent store cannot be loaded */
  complianceStoreAvailable: boolean;
  consentRequired: boolean;
  consent: ConsentSnapshot;
  agentAuthorized: boolean;
  telephonyHealthy: boolean;
  telephonyHealthKnown: boolean;
  /** Calling window in campaign timezone — simplified stub */
  withinCallingHours: boolean;
  callingHoursKnown: boolean;
  failClosed: boolean;
};

export type EligibilityResult = {
  decision: EligibilityDecision;
  reasons: BlockReason[];
};

function isValidE164(n: string | null): n is string {
  return typeof n === "string" && /^\+[1-9]\d{7,14}$/.test(n);
}

/**
 * Fail-closed eligibility gate. AI must never call this with invented consent.
 */
export function evaluateOutboundEligibility(
  input: EligibilityInput,
): EligibilityResult {
  const reasons: BlockReason[] = [];

  if (!input.complianceStoreAvailable) {
    reasons.push("COMPLIANCE_STORE_UNAVAILABLE");
  }
  if (!input.suppressionAvailable) {
    // Treat unavailable suppression as hard block when fail-closed
    if (input.failClosed) {
      reasons.push("COMPLIANCE_STORE_UNAVAILABLE");
    }
  }
  if (!input.telephonyHealthKnown || !input.telephonyHealthy) {
    reasons.push(
      input.telephonyHealthKnown ? "NO_TELEPHONY" : "TELEPHONY_HEALTH_UNKNOWN",
    );
  }
  if (!isValidE164(input.e164Number)) {
    reasons.push("INVALID_NUMBER");
  }
  if (!input.campaignEnabled) {
    reasons.push("CAMPAIGN_DISABLED");
  }
  if (input.suppressed) {
    reasons.push("SUPPRESSION_LIST");
  }
  if (!input.agentAuthorized) {
    reasons.push("AGENT_NOT_AUTHORIZED");
  }
  if (input.attemptCount >= input.maxAttempts) {
    reasons.push("ATTEMPT_LIMIT_REACHED");
  }
  if (!input.callingHoursKnown || !input.withinCallingHours) {
    reasons.push("OUTSIDE_CALLING_HOURS");
  }

  if (input.consentRequired) {
    if (input.consent.status === "unknown" || !input.complianceStoreAvailable) {
      reasons.push("CONSENT_STATUS_UNKNOWN");
    } else if (
      input.consent.status === "missing" ||
      input.consent.status === "withdrawn" ||
      !input.consent.evidencePresent
    ) {
      reasons.push("MISSING_REQUIRED_CONSENT");
    } else if (input.consent.expiresAt) {
      const exp = new Date(input.consent.expiresAt);
      if (Number.isNaN(exp.getTime()) || exp.getTime() <= input.now.getTime()) {
        reasons.push("CONSENT_EXPIRED");
      }
    }
  }

  // France consumer profile: only FR for now in stub country allowlist
  if (input.country !== "FR") {
    reasons.push("COUNTRY_NOT_ALLOWED");
  }

  const unique = [...new Set(reasons)];
  if (unique.length > 0) {
    return { decision: "BLOCKED", reasons: unique };
  }
  return { decision: "ALLOWED", reasons: [] };
}
