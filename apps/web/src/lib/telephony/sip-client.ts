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
    return { configured: true, dialMode: "server" };
  }
  const dialMode = data.dialMode === "server" ? ("server" as const) : undefined;
  // Server dial path: treat as ready for outbound (browser UA stays unused).
  if (dialMode === "server") {
    return { configured: true, dialMode };
  }
  return {
    configured: Boolean(data.configured),
    ...(dialMode ? { dialMode } : {}),
  };
}

/**
 * Block the softphone UI only when auth/config fetch failed.
 * Real mode uses server dial — missing browser SIP secrets is NOT a block.
 */
export function isRealModeBlocked(
  authMode: SoftphoneAuthMode,
  result: Pick<SipLoadResult, "status" | "config">,
): boolean {
  if (authMode !== "real") return false;
  if (result.config?.dialMode === "server") return false;
  if (result.status === "unauthorized") return true;
  if (result.status === "timeout" || result.status === "network") return true;
  if (result.status === "malformed" || result.status === "http") return true;
  return false;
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
