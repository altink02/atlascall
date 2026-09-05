export type SipClientConfig = {
  configured: boolean;
  wsUrl?: string;
  domain?: string;
  username?: string;
  password?: string;
  callerId?: string;
  uri?: string;
};

export type SipEnv = Record<string, string | undefined>;

function present(value: string | undefined): string {
  return (value ?? "").trim();
}

/** Pure builder so GET /api/telephony/sip-config stays vendor-agnostic and testable. */
export function buildSipClientConfig(
  authMode: string | undefined,
  env: SipEnv,
): SipClientConfig {
  if (authMode !== "real") {
    return { configured: false };
  }

  const isCommPeak =
    present(env.SIP_PROVIDER).toLowerCase() === "commpeak" ||
    present(env.TELEPHONY_PROVIDER).toLowerCase() === "commpeak";

  const domain =
    present(env.SIP_DOMAIN) || (isCommPeak ? "sip.commpeak.com" : "");
  const username = present(env.SIP_USERNAME);
  const password = present(env.SIP_PASSWORD);
  const callerId = present(env.SIP_CALLER_ID) || username;
  // CommPeak WebRTC softphone default when SIP_WS_URL omitted.
  const wsUrl =
    present(env.SIP_WS_URL) ||
    present(env.NEXT_PUBLIC_SIP_WS_URL) ||
    (isCommPeak ? "wss://sip.commpeak.com:7443" : "");

  const configured = Boolean(wsUrl && domain && username && password);
  if (!configured) {
    return { configured: false };
  }

  return {
    configured: true,
    wsUrl,
    domain,
    username,
    password,
    callerId,
    uri: `sip:${username}@${domain}`,
  };
}
