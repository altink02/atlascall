/**
 * Structured campaign launch preflight — machine codes for UI + API fail-closed start.
 */

export type CampaignPreflightBlockCode =
  | "CAMPAIGN_NOT_FOUND"
  | "SCRIPT_MISSING"
  | "CALLER_ID_MISSING"
  | "AGENTS_MISSING"
  | "LEADS_MISSING"
  | "OUTSIDE_CALLING_HOURS"
  | "OUTSIDE_WORKING_DAYS"
  | "INVALID_STATE"
  | "INTEGRATION_MISSING"
  | "DIAL_MODE_UNSUPPORTED"
  | "EMERGENCY_STOP";

export type CampaignPreflightCheck = {
  id: string;
  code: CampaignPreflightBlockCode | "OK";
  label: string;
  pass: boolean;
};

export type CampaignPreflightResult = {
  ok: boolean;
  decision: "ALLOWED" | "BLOCKED";
  codes: CampaignPreflightBlockCode[];
  reasons: string[];
  checks: CampaignPreflightCheck[];
};

export function campaignPreflightBlocked(
  codes: CampaignPreflightBlockCode[],
  reasons: string[],
  checks: CampaignPreflightCheck[],
): CampaignPreflightResult {
  return {
    ok: false,
    decision: "BLOCKED",
    codes,
    reasons,
    checks,
  };
}

export function campaignPreflightOk(checks: CampaignPreflightCheck[]): CampaignPreflightResult {
  return {
    ok: true,
    decision: "ALLOWED",
    codes: [],
    reasons: [],
    checks,
  };
}
