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
export type MakeCallOptions = {
  callId?: string;
  /** Verified E.164 CLI for From / PAI — never the SIP auth username. */
  callerId?: string;
};

export interface SipTrunkProvider {
  readonly name: string;
  register(): Promise<void>;
  makeCall(
    destinationNumber: string,
    options?: MakeCallOptions,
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

export type InviteOptions = {
  /** Verified E.164 CLI presented in From / P-Asserted-Identity. */
  callerId?: string;
};

export interface SipUaClient {
  start(): Promise<void>;
  stop(): Promise<void>;
  register(): Promise<void>;
  invite(destination: string, callId: string, options?: InviteOptions): Promise<void>;
  bye(callId: string): Promise<void>;
  onEvent(handler: (event: SipUaEvent) => void): void;
}

/** Normalize a phone CLI for SIP From/PAI; reject SIP usernames and junk. */
export function normalizeSipCallerId(
  raw: string | null | undefined,
  sipUsername?: string | null,
): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  if (sipUsername && value === sipUsername.trim()) return null;
  const compact = value.replace(/[\s()-]/g, "");
  if (!/^\+?[1-9]\d{6,14}$/.test(compact)) return null;
  return compact.startsWith("+") ? compact : `+${compact}`;
}

export function validateE164(destination: string): string {
  const trimmed = destination.trim().replace(/[\s()-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(trimmed)) {
    throw new Error("INVALID_DESTINATION: expected E.164 like +33123456789");
  }
  return trimmed;
}

const SIP_TRUNK_PROVIDERS = new Set(["commpeak", "didhub", "generic_sip", "sip.commpeak", "sip.didhub", "sip.carrier"]);

function defaultSipDomain(provider: string): string {
  if (provider === "didhub" || provider === "sip.didhub") return "sip.didhub.io";
  if (provider === "commpeak" || provider === "sip.commpeak") return "sip.commpeak.com";
  return "sip.example.invalid";
}

function normalizeSipProviderName(raw: string): string {
  if (raw === "sip.didhub") return "didhub";
  if (raw === "sip.commpeak") return "commpeak";
  if (raw === "sip.carrier") return "generic_sip";
  return raw;
}

export function loadSipProviderConfig(
  env: Record<string, string | undefined> = process.env,
): SipProviderConfig | null {
  const rawProvider = (env.SIP_PROVIDER ?? env.TELEPHONY_PROVIDER ?? "").trim().toLowerCase();
  if (!SIP_TRUNK_PROVIDERS.has(rawProvider)) return null;
  const provider = normalizeSipProviderName(rawProvider);

  const username = (env.SIP_USERNAME ?? "").trim();
  const password = env.SIP_PASSWORD ?? "";
  const domain = (env.SIP_DOMAIN ?? defaultSipDomain(provider)).trim();
  const port = Number(env.SIP_PORT ?? (provider === "didhub" ? "5060" : "5060"));
  const transport = ((env.SIP_TRANSPORT ?? "tcp").trim().toLowerCase() ||
    "tcp") as SipTransport;
  const channelLimit = Math.max(1, Number(env.SIP_CHANNEL_LIMIT ?? "1") || 1);
  const wsUrl = (env.SIP_WS_URL ?? "").trim() || undefined;
  // Never treat the SIP auth username as a phone CLI (common misconfig).
  const callerId = normalizeSipCallerId(env.SIP_CALLER_ID, username) ?? undefined;
  const inviteTimeoutMs = Number(env.SIP_INVITE_TIMEOUT_MS ?? "30000") || 30000;
  const registerTimeoutMs = Number(env.SIP_REGISTER_TIMEOUT_MS ?? "10000") || 10000;

  if (!username || !password) {
    throw new Error("SIP_CREDENTIALS_MISSING: SIP_USERNAME and SIP_PASSWORD are required");
  }
  if (!Number.isFinite(port) || port <= 0 || port > 65535) {
    throw new Error("SIP_CONFIG_INVALID: SIP_PORT must be 1-65535");
  }

  return {
    provider,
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
