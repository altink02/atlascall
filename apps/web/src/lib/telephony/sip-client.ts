import type { SipClientConfig } from "./sip-config";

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
  if (!data.configured) {
    return { configured: false };
  }
  const wsUrl = typeof data.wsUrl === "string" ? data.wsUrl : "";
  const domain = typeof data.domain === "string" ? data.domain : "";
  const username = typeof data.username === "string" ? data.username : "";
  const password = typeof data.password === "string" ? data.password : "";
  if (!wsUrl || !domain || !username || !password) {
    return { configured: false };
  }
  return {
    configured: true,
    wsUrl,
    domain,
    username,
    password,
    callerId: typeof data.callerId === "string" ? data.callerId : username,
    uri: typeof data.uri === "string" ? data.uri : `sip:${username}@${domain}`,
  };
}

export function isRealModeBlocked(
  authMode: SoftphoneAuthMode,
  result: Pick<SipLoadResult, "status" | "config">,
): boolean {
  if (authMode !== "real") return false;
  if (result.status === "loading" || result.status === "idle") return true;
  if (result.status !== "ok") return true;
  return !result.config?.configured;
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
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      return { status: "malformed", config: null, httpStatus: res.status };
    }
    const config = parseSipConfigPayload(json);
    if (!config) {
      return { status: "malformed", config: null, httpStatus: res.status };
    }
    return { status: "ok", config };
  } catch (err) {
    const name = err && typeof err === "object" && "name" in err ? String((err as { name: string }).name) : "";
    if (name === "AbortError" || name === "TimeoutError") {
      return { status: "timeout", config: null };
    }
    return { status: "network", config: null };
  } finally {
    clearTimeout(timer);
  }
}

export const AGENT_CRITICAL_UI = {
  workspace: "agent-workspace",
  callStatus: "agent-call-status",
  lead: "agent-lead",
  script: "agent-script",
  disposition: "agent-disposition",
  softphone: "agent-softphone",
  manualDial: "agent-manual-dial",
  bottomNav: "agent-bottom-nav",
} as const;
