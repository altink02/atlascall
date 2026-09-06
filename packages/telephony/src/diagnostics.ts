export type TelephonyErrorCode =
  | "authentication"
  | "authorization"
  | "invalid_destination"
  | "insufficient_balance"
  | "channel_limit"
  | "provider_unavailable"
  | "registration_failed"
  | "caller_id_rejected"
  | "network"
  | "timeout"
  | "application"
  | "forbidden"
  | "not_found"
  | "busy"
  | "no_answer"
  | "unknown";

export type TelephonyDiagnostic = {
  code: TelephonyErrorCode;
  message: string;
  sipStatus?: number;
  sipReason?: string;
  providerResponse?: string;
  requestId?: string;
  integrationId?: string;
  provider?: string;
  timestamp: string;
};

export function classifyTelephonyFailure(raw: string, sipStatus?: number): TelephonyDiagnostic {
  const message = raw || "Unknown telephony failure";
  const lower = message.toLowerCase();
  let code: TelephonyErrorCode = "unknown";

  if (/invalid credentials/i.test(message) || sipStatus === 401 || /digest|unauthorized|sip_auth|SIP_REGISTER_FAILED:\s*401/i.test(message)) {
    code = "authentication";
  } else if (sipStatus === 403 || /forbidden|acl|ip.?restrict/i.test(message)) {
    code = "authorization";
  } else if (sipStatus === 404 || /not found|user unknown/i.test(message)) {
    code = "not_found";
  } else if (sipStatus === 486 || /busy/i.test(message)) {
    code = "busy";
  } else if (sipStatus === 408 || /timeout|SIP_TIMEOUT/i.test(message)) {
    code = "timeout";
  } else if (/channel.?limit|SIP_CHANNEL_LIMIT/i.test(message)) {
    code = "channel_limit";
  } else if (/invalid.?destination|e\.?164/i.test(message)) {
    code = "invalid_destination";
  } else if (/register|SIP_REGISTER/i.test(message)) {
    code = "registration_failed";
  } else if (/caller.?id|cli/i.test(message)) {
    code = "caller_id_rejected";
  } else if (/balance|payment|credit/i.test(message)) {
    code = "insufficient_balance";
  } else if (/network|econnrefused|enotfound/i.test(lower)) {
    code = "network";
  } else if (/unavailable|503/i.test(message)) {
    code = "provider_unavailable";
  } else {
    code = "application";
  }

  return {
    code,
    message: humanizeTelephonyError(code, message, sipStatus),
    ...(sipStatus !== undefined ? { sipStatus } : {}),
    ...(sipStatus !== undefined ? { sipReason: message } : {}),
    providerResponse: message.slice(0, 500),
    timestamp: new Date().toISOString(),
  };
}

function humanizeTelephonyError(
  code: TelephonyErrorCode,
  raw: string,
  sipStatus?: number,
): string {
  const sip = sipStatus ? ` (SIP ${sipStatus})` : "";
  switch (code) {
    case "authentication":
      return `CommPeak rejected SIP credentials${sip}. In CommPeak Portal → SIP Accounts: use Reset Password (key icon), set a new SIP password, clear any IP ACL on that account, confirm Status=Active, then Save again on SIP & test calls.`;
    case "authorization":
      return `Provider forbidden this call${sip}. Likely IP ACL on the SIP account (Render IPs change), Allowed Caller IDs, or account permission.`;
    case "invalid_destination":
      return "Destination must be a valid E.164 number (e.g. +33123456789).";
    case "channel_limit":
      return "Channel limit reached for this integration. End another call or raise the limit.";
    case "registration_failed":
      return `SIP registration failed${sip}. Verify domain/port/transport and account status.`;
    case "timeout":
      return `No timely response from provider${sip}. Check network/UDP reachability.`;
    case "caller_id_rejected":
      return "Caller ID not authorized for this provider account. Use a verified CommPeak Allowed Caller ID / DID.";
    case "provider_unavailable":
      return `CommPeak rejected the call${sip}. Check Allowed Caller IDs (verified DID), balance/rate cap, destination on your SIP plan, and SIP_TECH_PREFIX if required. Portal → Failed SIP Calls shows codes 100–141. Detail: ${raw.slice(0, 160)}`;
    default:
      return `${raw}${sip}`;
  }
}
