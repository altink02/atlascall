/**
 * SIP trunk abstraction — modular so CommPeak / Twilio / Asterisk / Telnyx
 * can plug in without rewriting dialer or agent UI.
 */

export type SipCallPhase =
  | "initiating"
  | "ringing"
  | "answered"
  | "ended"
  | "failed";

export type SipTransport = "udp" | "tcp" | "tls" | "ws" | "wss";

export type SipProviderConfig = {
  provider: string;
  username: string;
  password: string;
  domain: string;
  port: number;
  transport: SipTransport;
  channelLimit: number;
  /** Optional WSS URL for WebRTC softphones (CommPeak: wss://sip.commpeak.com:7443). */
  wsUrl?: string | undefined;
  callerId?: string | undefined;
  /** Outbound call setup timeout (ms). */
  inviteTimeoutMs?: number | undefined;
  /** REGISTER timeout (ms). Keep short so cloud proxies don't 502. */
  registerTimeoutMs?: number | undefined;
};

export type MakeCallResult = {
  callId: string;
  status: SipCallPhase;
  detail?: string;
};

/**
 * SIP-oriented provider surface requested for trunk integrations.
 * Existing dialer code continues to use TelephonyProvider.placeCall.
 */
export interface SipTrunkProvider {
  readonly name: string;
  register(): Promise<void>;
  makeCall(
    destinationNumber: string,
    options?: { callId?: string },
  ): Promise<MakeCallResult>;
  hangup(callId: string): Promise<void>;
  getSipCallStatus(callId: string): Promise<SipCallPhase>;
}

/** Low-level SIP UA used by CommPeakProvider (injectable for unit tests). */
export type SipUaEvent =
  | { type: "registered" }
  | { type: "registration_failed"; reason: string; code?: number }
  | { type: "invite_sent"; callId: string; destination: string }
  | { type: "response"; callId: string; code: number; reason: string }
  | { type: "call_state"; callId: string; phase: SipCallPhase; detail?: string };

export interface SipUaClient {
  start(): Promise<void>;
  stop(): Promise<void>;
  register(): Promise<void>;
  invite(destination: string, callId: string): Promise<void>;
  bye(callId: string): Promise<void>;
  onEvent(handler: (event: SipUaEvent) => void): void;
}

export function validateE164(destination: string): string {
  const trimmed = destination.trim().replace(/[\s()-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(trimmed)) {
    throw new Error("INVALID_DESTINATION: expected E.164 like +33123456789");
  }
  return trimmed;
}

export function loadSipProviderConfig(
  env: Record<string, string | undefined> = process.env,
): SipProviderConfig | null {
  const provider = (env.SIP_PROVIDER ?? env.TELEPHONY_PROVIDER ?? "").trim().toLowerCase();
  if (provider !== "commpeak") return null;

  const username = (env.SIP_USERNAME ?? "").trim();
  const password = env.SIP_PASSWORD ?? "";
  const domain = (env.SIP_DOMAIN ?? "sip.commpeak.com").trim();
  const port = Number(env.SIP_PORT ?? "5060");
  const transport = ((env.SIP_TRANSPORT ?? "tcp").trim().toLowerCase() ||
    "tcp") as SipTransport;
  const channelLimit = Math.max(1, Number(env.SIP_CHANNEL_LIMIT ?? "1") || 1);
  const wsUrl = (env.SIP_WS_URL ?? "").trim() || undefined;
  const callerId = (env.SIP_CALLER_ID ?? "").trim() || undefined;
  const inviteTimeoutMs = Number(env.SIP_INVITE_TIMEOUT_MS ?? "30000") || 30000;
  const registerTimeoutMs = Number(env.SIP_REGISTER_TIMEOUT_MS ?? "10000") || 10000;

  if (!username || !password) {
    throw new Error("SIP_CREDENTIALS_MISSING: SIP_USERNAME and SIP_PASSWORD are required");
  }
  if (!Number.isFinite(port) || port <= 0 || port > 65535) {
    throw new Error("SIP_CONFIG_INVALID: SIP_PORT must be 1-65535");
  }

  return {
    provider: "commpeak",
    username,
    password,
    domain,
    port,
    transport,
    channelLimit,
    wsUrl,
    callerId,
    inviteTimeoutMs,
    registerTimeoutMs,
  };
}

/** Redact secrets from log lines. */
export function safeSipLogMessage(message: string): string {
  return message
    .replace(/(password|passwd|secret|authorization|jwt)[=:]\s*["']?[^"'\s,;]+/gi, "$1=***")
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer ***");
}
