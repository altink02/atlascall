import type { SipClientConfig } from "./sip-config";

/** Stable test ids for AGENT desktop / shell contracts. */
export const AGENT_CRITICAL_UI = {
  workspace: "agent-workspace",
  callStatus: "agent-call-status",
  lead: "agent-lead",
  script: "agent-script",
  disposition: "agent-disposition",
  manualDial: "agent-manual-dial",
  bottomNav: "agent-bottom-nav",
} as const;

export type SoftphoneAuthMode = "demo" | "real";

export type SipLoadStatus =
  | "idle"
  | "loading"
  | "ok"
  | "unauthorized"
  | "timeout"
  | "network"
  | "malformed"
  | "http";

export type SipLoadResult = {
  status: SipLoadStatus;
  config: SipClientConfig | null;
  httpStatus?: number;
};

const SIP_FETCH_TIMEOUT_MS = 8000;

export function parseSipConfigPayload(json: unknown): SipClientConfig | null {
  if (!json || typeof json !== "object") return null;
  const root = json as Record<string, unknown>;
  const data = (root.data ?? root) as Record<string, unknown>;
  if (!data || typeof data !== "object") return null;
  if (typeof data.configured !== "boolean") return null;
  // Passwords are never accepted from the wire — server dial owns credentials.
  if ("password" in data && data.password) {
    return { configured: false, dialMode: "server" };
  }
  if (!data.configured) {
    return {
      configured: false,
      ...(data.dialMode === "server" ? { dialMode: "server" as const } : {}),
    };
  }
  return { configured: false, dialMode: "server" };
}

/** Softphone UA is never used for live carrier dial; agents use server APIs. */
export function isRealModeBlocked(
  authMode: SoftphoneAuthMode,
  result: Pick<SipLoadResult, "status" | "config">,
): boolean {
  if (authMode !== "real") return false;
  // Real mode always blocks browser SIP UA (no secrets in browser).
  void result;
  return true;
}

export function allowSoftphoneSimulation(authMode: SoftphoneAuthMode): boolean {
  return authMode === "demo";
}

export async function fetchSipConfig(
  fetcher: typeof fetch = fetch,
  timeoutMs = SIP_FETCH_TIMEOUT_MS,
): Promise<SipLoadResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetcher("/api/telephony/sip-config", {
      signal: controller.signal,
      credentials: "same-origin",
    });
    if (res.status === 401 || res.status === 403) {
      return { status: "unauthorized", config: null, httpStatus: res.status };
    }
    if (!res.ok) {
      return { status: "http", config: null, httpStatus: res.status };
    }
    const json: unknown = await res.json();
    const config = parseSipConfigPayload(json);
    if (!config) return { status: "malformed", config: null, httpStatus: res.status };
    return { status: "ok", config, httpStatus: res.status };
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    if (name === "AbortError") return { status: "timeout", config: null };
    return { status: "network", config: null };
  } finally {
    clearTimeout(timer);
  }
}
