export type TelephonyErrorCode =
  | "authentication"
  | "authorization"
  | "invalid_destination"
  | "insufficient_balance"
  | "channel_limit"
  | "provider_unavailable"
  | "registration_failed"
  | "caller_id_rejected"
  | "configuration_error"
  | "network"
  | "timeout"
  | "application"
  | "forbidden"
  | "not_found"
  | "busy"
  | "no_answer"
  | "media_failure"
  | "transport_unavailable"
  | "unknown";

/** Stable machine codes for UI / ops (never secrets). */
export type TelephonyMachineCode =
  | "AUTHENTICATION_FAILED"
  | "ACL_REJECTED"
  | "INVALID_DESTINATION"
  | "INVALID_CALLER_ID"
  | "INSUFFICIENT_BALANCE"
  | "CHANNEL_LIMIT"
  | "PROVIDER_TIMEOUT"
  | "SIP_403"
  | "SIP_404"
  | "SIP_408"
  | "SIP_486"
  | "SIP_487"
  | "SIP_488"
  | "SIP_500"
  | "SIP_503"
  | "REGISTRATION_FAILED"
  | "TRANSPORT_UNAVAILABLE"
  | "DNS_FAILURE"
  | "TLS_FAILURE"
  | "MEDIA_NEGOTIATION_FAILED"
  | "CONFIGURATION_ERROR"
  | "PROVIDER_REJECTED"
  | "COLD_START"
  | "UNKNOWN_PROVIDER_ERROR";

export type TelephonyDiagnostic = {
  code: TelephonyErrorCode;
  machineCode: TelephonyMachineCode;
  message: string;
  humanMessage: string;
  technicalMessage: string;
  retryable: boolean;
  userSafeAction: string;
  operatorAction: string;
  sipStatus?: number;
  sipReason?: string;
  providerResponse?: string;
  requestId?: string;
  callId?: string;
  providerCallId?: string;
  integrationId?: string;
  provider?: string;
  timestamp: string;
};

function machineCodeFor(
  code: TelephonyErrorCode,
  sipStatus?: number,
): TelephonyMachineCode {
  if (sipStatus === 403) return "SIP_403";
  if (sipStatus === 404) return "SIP_404";
  if (sipStatus === 408) return "SIP_408";
  if (sipStatus === 486) return "SIP_486";
  if (sipStatus === 487) return "SIP_487";
  if (sipStatus === 488) return "SIP_488";
  if (sipStatus === 500) return "SIP_500";
  if (sipStatus === 503) return "SIP_503";
  switch (code) {
    case "authentication":
      return "AUTHENTICATION_FAILED";
    case "authorization":
      return "ACL_REJECTED";
    case "invalid_destination":
      return "INVALID_DESTINATION";
    case "caller_id_rejected":
      return "INVALID_CALLER_ID";
    case "insufficient_balance":
      return "INSUFFICIENT_BALANCE";
    case "channel_limit":
      return "CHANNEL_LIMIT";
    case "timeout":
      return "PROVIDER_TIMEOUT";
    case "registration_failed":
      return "REGISTRATION_FAILED";
    case "configuration_error":
      return "CONFIGURATION_ERROR";
    case "transport_unavailable":
      return "TRANSPORT_UNAVAILABLE";
    case "network":
      return "DNS_FAILURE";
    case "media_failure":
      return "MEDIA_NEGOTIATION_FAILED";
    case "provider_unavailable":
      return sipStatus === 503 ? "SIP_503" : "PROVIDER_REJECTED";
    default:
      return "UNKNOWN_PROVIDER_ERROR";
  }
}

export function classifyTelephonyFailure(raw: string, sipStatus?: number): TelephonyDiagnostic {
  const message = raw || "Unknown telephony failure";
  const lower = message.toLowerCase();
  const parsedSip =
    sipStatus ??
    (() => {
      const m = /\b(40[0-9]|48[6-8]|50[0-3])\b/.exec(message);
      return m ? Number(m[1]) : undefined;
    })();
  let code: TelephonyErrorCode = "unknown";

  if (/configuration_error|not_configured|telephony_not_configured|twilio_twiml_url_required/i.test(message)) {
    code = "configuration_error";
  } else if (/invalid credentials/i.test(message) || parsedSip === 401 || /digest|unauthorized|sip_auth|SIP_REGISTER_FAILED:\s*401/i.test(message)) {
    code = "authentication";
  } else if (parsedSip === 403 || /forbidden|acl|ip.?restrict/i.test(message)) {
    code = "authorization";
  } else if (parsedSip === 404 || /not found|user unknown/i.test(message)) {
    code = "not_found";
  } else if (parsedSip === 486 || /busy/i.test(message)) {
    code = "busy";
  } else if (parsedSip === 408 || /timeout|SIP_TIMEOUT/i.test(message)) {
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
  } else if (/udp|tcp|tls|transport/i.test(lower) && /fail|block|unreachable/i.test(lower)) {
    code = "transport_unavailable";
  } else if (/sdp|rtp|media/i.test(lower)) {
    code = "media_failure";
  } else if (/network|econnrefused|enotfound/i.test(lower)) {
    code = "network";
  } else if (/unavailable|503/i.test(message) || parsedSip === 503) {
    code = "provider_unavailable";
  } else {
    code = "application";
  }

  const humanMessage = humanizeTelephonyError(code, message, parsedSip);
  const machineCode = machineCodeFor(code, parsedSip);
  const retryable =
    code === "timeout" ||
    code === "provider_unavailable" ||
    code === "transport_unavailable" ||
    parsedSip === 503 ||
    parsedSip === 408 ||
    /cold.?start|empty_upstream/i.test(message);

  return {
    code,
    machineCode,
    message: humanMessage,
    humanMessage,
    technicalMessage: message.slice(0, 500),
    retryable,
    userSafeAction: userActionFor(code, retryable),
    operatorAction: operatorActionFor(code, parsedSip),
    ...(parsedSip !== undefined ? { sipStatus: parsedSip } : {}),
    ...(parsedSip !== undefined ? { sipReason: message } : {}),
    providerResponse: message.slice(0, 500),
    timestamp: new Date().toISOString(),
  };
}

function userActionFor(code: TelephonyErrorCode, retryable: boolean): string {
  if (retryable) return "Wait 30–60 seconds and retry. If it keeps failing, contact your admin.";
  switch (code) {
    case "invalid_destination":
      return "Check the phone number includes country code (E.164).";
    case "insufficient_balance":
      return "Ask your admin to top up the wallet or grant package minutes.";
    case "configuration_error":
      return "Telephony is not configured. An admin must connect a SIP/Twilio provider.";
    default:
      return "Do not retry blindly — ask an admin to check telephony diagnostics.";
  }
}

function operatorActionFor(code: TelephonyErrorCode, sipStatus?: number): string {
  if (sipStatus === 503) {
    return "CommPeak Portal → Failed SIP Calls + Allowed Caller IDs + balance/rate cap + tech prefix/call plan for destination.";
  }
  switch (code) {
    case "authentication":
      return "Reset SIP password; clear IP ACL; confirm account Active; re-save integration.";
    case "configuration_error":
      return "Set SIP_PROVIDER=commpeak with SIP_USERNAME/PASSWORD/DOMAIN; SIP_TRANSPORT=tcp on Render.";
    case "registration_failed":
      return "Check SIP_TRANSPORT (prefer tcp), domain/port, credentials, and Render egress.";
    case "transport_unavailable":
      return "Switch SIP_TRANSPORT=tcp; confirm cloud host allows SIP egress.";
    default:
      return "Inspect API logs for [sip:commpeak] INVITE final line; correlate requestId/callId.";
  }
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
    case "configuration_error":
      return "Telephony is NOT CONFIGURED. Set a real SIP/Twilio provider — mock is not used in production.";
    case "provider_unavailable":
      return `CommPeak rejected the call${sip}. Check Allowed Caller IDs (verified DID in From header), balance/rate cap (Q.850 cause 41 / x-rate), destination on your SIP plan, and SIP_TECH_PREFIX if required. Portal → Failed SIP Calls shows codes 100–141. Detail: ${raw.slice(0, 160)}`;
    case "transport_unavailable":
      return `SIP transport unavailable${sip}. Prefer SIP_TRANSPORT=tcp on cloud hosts.`;
    case "media_failure":
      return `Media negotiation failed${sip}. Agent audio bridge may be missing — signaling-only mode cannot complete talk path.`;
    default:
      return `${raw}${sip}`;
  }
}
