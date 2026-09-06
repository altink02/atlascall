/**
 * Shared outbound pre-dial gate outcomes.
 * All outbound paths (dialer, lead dial, free test) must use PreDialGateService —
 * free/test dials must not invent success when lead+campaign context exists.
 */
import type { BlockReason } from "@atlascall/compliance";

export type PreDialBlockCode =
  | "NO_TELEPHONY_INTEGRATION"
  | "TELEPHONY_UNHEALTHY"
  | "TELEPHONY_NOT_CONFIGURED"
  | "NO_CALLER_ID"
  | "INVALID_CALLER_ID"
  | "DNC_SUPPRESSED"
  | "COMPLIANCE_BLOCKED"
  | "MISSING_REQUIRED_CONSENT"
  | "CONSENT_EXPIRED"
  | "CONSENT_STATUS_UNKNOWN"
  | "ATTEMPT_LIMIT_REACHED"
  | "INVALID_NUMBER"
  | "AGENT_NOT_AUTHORIZED"
  | "COUNTRY_NOT_ALLOWED"
  | "CAMPAIGN_NOT_RUNNING"
  | "CAMPAIGN_DISABLED"
  | "OUTSIDE_CALLING_HOURS"
  | "OUTSIDE_WORKING_DAYS"
  | "WALLET_EMPTY"
  | "BILLING_BLOCKED"
  | "ORG_SUSPENDED"
  | "AGENT_NOT_READY"
  | "COMPLIANCE_STORE_UNAVAILABLE"
  | "LEAD_REQUIRED"
  | "EMERGENCY_STOP";

export type PreDialPath = "campaign" | "lead_manual" | "free_test";

export type PreDialResult =
  | { ok: true; path: PreDialPath; notes?: string[] }
  | {
      ok: false;
      path: PreDialPath;
      code: PreDialBlockCode;
      codes: PreDialBlockCode[];
      message: string;
      reasons: string[];
    };

export function preDialBlocked(
  path: PreDialPath,
  code: PreDialBlockCode,
  message: string,
  extraCodes: PreDialBlockCode[] = [],
): PreDialResult {
  const codes = [...new Set([code, ...extraCodes])];
  return {
    ok: false,
    path,
    code,
    codes,
    message,
    reasons: [message],
  };
}

export function preDialOk(path: PreDialPath, notes?: string[]): PreDialResult {
  return notes?.length ? { ok: true, path, notes } : { ok: true, path };
}

/** Map package eligibility BlockReason → API PreDialBlockCode */
export function mapEligibilityReason(reason: BlockReason): PreDialBlockCode {
  switch (reason) {
    case "SUPPRESSION_LIST":
      return "DNC_SUPPRESSED";
    case "OUTSIDE_CALLING_HOURS":
      return "OUTSIDE_CALLING_HOURS";
    case "MISSING_REQUIRED_CONSENT":
      return "MISSING_REQUIRED_CONSENT";
    case "CONSENT_EXPIRED":
      return "CONSENT_EXPIRED";
    case "CONSENT_STATUS_UNKNOWN":
      return "CONSENT_STATUS_UNKNOWN";
    case "CAMPAIGN_DISABLED":
      return "CAMPAIGN_DISABLED";
    case "ATTEMPT_LIMIT_REACHED":
      return "ATTEMPT_LIMIT_REACHED";
    case "INVALID_NUMBER":
      return "INVALID_NUMBER";
    case "AGENT_NOT_AUTHORIZED":
      return "AGENT_NOT_AUTHORIZED";
    case "NO_TELEPHONY":
      return "TELEPHONY_UNHEALTHY";
    case "TELEPHONY_HEALTH_UNKNOWN":
      return "TELEPHONY_UNHEALTHY";
    case "COUNTRY_NOT_ALLOWED":
      return "COUNTRY_NOT_ALLOWED";
    case "COMPLIANCE_STORE_UNAVAILABLE":
      return "COMPLIANCE_STORE_UNAVAILABLE";
    default:
      return "COMPLIANCE_BLOCKED";
  }
}
