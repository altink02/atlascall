/**
 * Shared outbound pre-dial gate outcomes.
 * Dialer already runs full ComplianceService; free/test dials must not invent success.
 */
export type PreDialBlockCode =
  | "NO_TELEPHONY_INTEGRATION"
  | "TELEPHONY_UNHEALTHY"
  | "TELEPHONY_NOT_CONFIGURED"
  | "NO_CALLER_ID"
  | "INVALID_CALLER_ID"
  | "DNC_SUPPRESSED"
  | "COMPLIANCE_BLOCKED"
  | "CAMPAIGN_NOT_RUNNING"
  | "OUTSIDE_CALLING_HOURS"
  | "OUTSIDE_WORKING_DAYS"
  | "WALLET_EMPTY"
  | "BILLING_BLOCKED"
  | "ORG_SUSPENDED"
  | "AGENT_NOT_READY";

export type PreDialResult =
  | { ok: true }
  | {
      ok: false;
      code: PreDialBlockCode;
      message: string;
    };

export function preDialBlocked(code: PreDialBlockCode, message: string): PreDialResult {
  return { ok: false, code, message };
}

export function preDialOk(): PreDialResult {
  return { ok: true };
}
