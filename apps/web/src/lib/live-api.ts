/** Fetch helper for live-mode API proxy routes. */
export async function proxyJson<T = unknown>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: boolean; data: T | null; error: string | null }> {
  try {
    const res = await fetch(`/api/proxy/${path.replace(/^\//, "")}`, {
      cache: "no-store",
      ...init,
      headers: {
        "content-type": "application/json",
        ...init?.headers,
      },
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const err = (json as { error?: { message?: string } | string } | null)?.error;
      const msg =
        typeof err === "string"
          ? err
          : typeof err?.message === "string"
            ? err.message
            : res.statusText;
      return { ok: false, data: null, error: msg || "Request failed" };
    }
    const data = (json as { data?: T })?.data ?? (json as T);
    return { ok: true, data: data as T, error: null };
  } catch {
    return { ok: false, data: null, error: "Network error" };
  }
}

export type ApiCampaign = {
  id: string;
  name: string;
  description: string;
  dialMode: string;
  state: string;
  dialerNumber: string;
  leads: number;
  answered: number;
  createdAt: string;
  scriptId?: string | null;
  phoneNumberId?: string | null;
  maxAttempts?: number;
  retryDelayMin?: number;
  callingHoursStart?: string;
  callingHoursEnd?: string;
};

export function mapApiCampaign(c: ApiCampaign) {
  return {
    id: c.id,
    name: c.name,
    mode: (c.dialMode === "manual" || c.dialMode === "preview" || c.dialMode === "progressive" || c.dialMode === "predictive"
      ? c.dialMode
      : "preview") as "manual" | "preview" | "progressive" | "predictive" | "autodial",
    state: c.state as "draft" | "testing" | "ready" | "running" | "paused" | "stopped" | "completed" | "archived",
    leads: c.leads,
    answered: c.answered,
    dialerNumber: c.dialerNumber || "—",
    description: c.description || "",
    createdAt: c.createdAt.slice(0, 10),
  };
}

export type WallboardData = {
  agents: {
    userId: string;
    name: string;
    role: string;
    status: string;
    pauseReason: string | null;
    campaignId: string | null;
    currentCallId: string | null;
    updatedAt: string;
  }[];
  activeCalls: {
    id: string;
    leadName: string;
    phone: string;
    agentId: string | null;
    status: string;
    startedAt: string;
    campaignId: string | null;
  }[];
  campaigns: {
    id: string;
    name: string;
    leadCount: number;
    connectedCount: number;
    queueWaiting: number;
  }[];
  stats: {
    agentsReady: number;
    agentsOnCall: number;
    agentsPaused: number;
    activeCalls: number;
  };
};

export type ReportsSummary = {
  overview: {
    totalCalls: number;
    answered: number;
    connectRate: number;
    totalTalkMinutes: number;
    totalLeads: number;
    activeCampaigns: number;
    revenueCents?: number;
    providerCostCents?: number;
    marginCents?: number;
    marginPct?: number;
    chargedCalls?: number;
  };
  dispositions: { disposition: string; count: number }[];
  agentPerformance: {
    agentId: string;
    agentName: string;
    calls: number;
    answered: number;
    talkMinutes: number;
    avgTalkSec?: number;
    connectRate: number;
  }[];
  campaignPerformance: {
    id: string;
    name: string;
    state: string;
    leads: number;
    calls?: number;
    connected: number;
    connectRate: number;
  }[];
  leadFunnel?: { status: string; count: number }[];
  callbacks?: {
    total: number;
    byStatus: { status: string; count: number }[];
    scheduled: number;
    due: number;
    completed: number;
    missed: number;
    cancelled: number;
  };
  compliance?: {
    suppressionEntries: number;
    dncBlockedCalls: number;
  };
  margin?: {
    sellCents: number;
    buyCents: number;
    marginCents: number;
    marginPct: number;
    chargedCalls: number;
    byCampaign: Array<{
      campaignId: string;
      campaignName: string;
      calls: number;
      sellCents: number;
      buyCents: number;
      marginCents: number;
    }>;
  };
};

export type ApiRecording = {
  id: string;
  callId: string;
  leadName: string | null;
  agentName: string | null;
  campaignName: string | null;
  durationSec: number;
  createdAt: string;
  retainedUntil: string | null;
  hasAudio: boolean;
  audioStatus?: "available" | "UNAVAILABLE";
  playbackUrl?: string | null;
  playbackExpiresAt?: string | null;
};

export type ApiSuppression = {
  id: string;
  phone: string;
  reason: string;
  permanent: boolean;
  expiresAt: string | null;
  createdAt: string;
};
