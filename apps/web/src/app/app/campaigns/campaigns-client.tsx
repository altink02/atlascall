"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { DEMO_CAMPAIGNS, type DemoCampaign } from "@/demo/seed";
import styles from "./campaigns.module.css";
import shared from "@/components/module-page.module.css";
import { ModuleInfo } from "@/components/module-info";
import { useToast } from "@/components/app-toast";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";
import type { RoleCode } from "@atlascall/rbac";
import { mapApiCampaign, proxyJson, type ApiCampaign } from "@/lib/live-api";

// ─── Types ─────────────────────────────────────────────────────────────────────

type CampaignState =
  | "draft"
  | "testing"
  | "ready"
  | "running"
  | "paused"
  | "stopped"
  | "completed"
  | "archived";
type DialMode = "manual" | "preview" | "progressive" | "predictive" | "autodial";

interface ExtendedCampaign {
  id: string;
  name: string;
  mode: DialMode;
  state: CampaignState;
  leads: number;
  answered: number;
  dialerNumber: string;
  description: string;
  createdAt: string;
}

function dedupeSipOptions(
  items: {
    id: string;
    definitionId?: string;
    name?: string;
    category?: string;
    enabled?: boolean;
  }[],
): { id: string; label: string }[] {
  const sip = items.filter((i) => i.category === "sip" || i.definitionId?.startsWith("sip."));
  const byDef = new Map<string, { id: string; label: string }>();
  for (const item of sip) {
    if (item.enabled === false) continue;
    const def = item.definitionId ?? item.id.split("__").pop() ?? item.id;
    const label = item.name ?? def;
    const isOrg = item.id.includes("__");
    const existing = byDef.get(def);
    if (!existing || (isOrg && !existing.id.includes("__"))) {
      byDef.set(def, { id: item.id, label: isOrg ? `${label} (assigned)` : label });
    }
  }
  return [...byDef.values()];
}

// ─── Static data helpers ────────────────────────────────────────────────────────

function extendDemo(c: DemoCampaign): ExtendedCampaign {
  const descs: Record<string, string> = {
    camp_demo_auto: "Outbound FR sales push Q3 — autodial mode.",
    camp_demo_preview: "Preview dialing for premium leads.",
  };
  return {
    id: c.id,
    name: c.name,
    mode: c.mode as DialMode,
    state: c.state as CampaignState,
    leads: c.leads,
    answered: c.answered,
    dialerNumber: c.dialerNumber,
    description: descs[c.id] ?? "",
    createdAt: c.id === "camp_demo_auto" ? "2026-08-20" : "2026-08-22",
  };
}

const STATES: { value: CampaignState | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "testing", label: "Testing" },
  { value: "ready", label: "Ready" },
  { value: "running", label: "Running" },
  { value: "paused", label: "Paused" },
  { value: "stopped", label: "Stopped" },
  { value: "completed", label: "Completed" },
];

const DIAL_MODES: {
  value: DialMode;
  label: string;
  desc: string;
  warn?: string;
}[] = [
  {
    value: "manual",
    label: "Manual",
    desc: "Agent initiates every call. Full control.",
  },
  {
    value: "preview",
    label: "Preview",
    desc: "Agent sees lead before dialing. Best for complex sales.",
  },
  {
    value: "progressive",
    label: "Progressive",
    desc: "Auto-dials one call at a time per agent. Balanced speed.",
  },
];

const DIAL_MODE_LABELS: Partial<Record<DialMode, string>> = {
  manual: "Manual",
  preview: "Preview",
  progressive: "Progressive",
  autodial: "Auto-Dial",
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const INITIAL_DATA: ExtendedCampaign[] = [
  extendDemo(DEMO_CAMPAIGNS[0]!),
  extendDemo(DEMO_CAMPAIGNS[1]!),
  {
    id: "camp_extra_1",
    name: "EMEA Outbound — Q4 Offer",
    mode: "progressive" as DialMode,
    state: "running",
    leads: 320,
    answered: 87,
    dialerNumber: "+33184990042",
    description: "Q4 outreach across Germany, Austria, Switzerland.",
    createdAt: "2026-08-15",
  },
  {
    id: "camp_extra_2",
    name: "Churn Prevention — At-Risk",
    mode: "preview",
    state: "paused",
    leads: 45,
    answered: 9,
    dialerNumber: "+33184990043",
    description: "Proactive retention calls for accounts flagged in CRM.",
    createdAt: "2026-08-10",
  },
  {
    id: "camp_extra_3",
    name: "New Product Launch — BeNe",
    mode: "progressive",
    state: "draft",
    leads: 0,
    answered: 0,
    dialerNumber: "+33184990044",
    description: "Launch campaign for BeNe region. Draft — not yet configured.",
    createdAt: "2026-08-25",
  },
  {
    id: "camp_extra_4",
    name: "Event Follow-up — Paris Summit",
    mode: "manual",
    state: "completed",
    leads: 150,
    answered: 62,
    dialerNumber: "+33184990045",
    description: "Post-event follow-up for Paris Summit attendees.",
    createdAt: "2026-07-30",
  },
  {
    id: "camp_extra_5",
    name: "Lead Re-engagement — Dormant",
    mode: "progressive" as DialMode,
    state: "stopped",
    leads: 210,
    answered: 31,
    dialerNumber: "+33184990046",
    description: "Attempting to revive cold leads. Stopped due to low answer rate.",
    createdAt: "2026-08-05",
  },
];

// ─── Component ─────────────────────────────────────────────────────────────────

export function CampaignsClient({
  authMode = "demo",
  role,
}: {
  authMode?: AuthMode;
  role?: RoleCode;
}) {
  const dict = useDictionary();
  const demo = dict.demo;
  const cp = dict.campaignsPage;
  const mi = dict.moduleInfo;
  const { notify } = useToast();
  const isLive = authMode === "real";
  const isPlatformAdmin = role === "PLATFORM_SUPER_ADMIN";
  const [campaigns, setCampaigns] = useState<ExtendedCampaign[]>(isLive ? [] : INITIAL_DATA);
  const [loading, setLoading] = useState(isLive);
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<CampaignState | "all">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [showEmergencyStop, setShowEmergencyStop] = useState(false);
  const [emergencyActive, setEmergencyActive] = useState(false);
  const [orgOptions, setOrgOptions] = useState<{ id: string; name: string }[]>([]);
  const [emergencyOrgId, setEmergencyOrgId] = useState("");
  const [showWizard, setShowWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);

  const [wName, setWName] = useState("");
  const [wDesc, setWDesc] = useState("");
  const [wMode, setWMode] = useState<DialMode>("progressive");
  const [wNumber, setWNumber] = useState("+33184990042");
  const [wIntegrationId, setWIntegrationId] = useState("");
  const [wCallerIdId, setWCallerIdId] = useState("");
  const [sipOptions, setSipOptions] = useState<{ id: string; label: string }[]>([]);
  const [callerOptions, setCallerOptions] = useState<{ id: string; label: string; e164: string }[]>([]);
  const [wStartTime, setWStartTime] = useState("09:00");
  const [wEndTime, setWEndTime] = useState("18:00");
  const [wDays, setWDays] = useState<Set<string>>(
    new Set(["Mon", "Tue", "Wed", "Thu", "Fri"])
  );
  const [wMaxAttempts, setWMaxAttempts] = useState(3);
  const [wRetryDelay, setWRetryDelay] = useState(30);
  const [wConsentRequired, setWConsentRequired] = useState(true);
  const [wSuppression, setWSuppression] = useState(true);

  const [confirmAction, setConfirmAction] = useState<{
    campaignId: string;
    action: "start" | "stop";
    campaignName: string;
  } | null>(null);
  const [preflight, setPreflight] = useState<{
    ok: boolean;
    reasons: string[];
    checks: { id: string; label: string; pass: boolean }[];
  } | null>(null);

  const emergencyOrgBody = useCallback(
    (extra?: Record<string, unknown>) => {
      const body: Record<string, unknown> = { ...(extra ?? {}) };
      if (isPlatformAdmin && emergencyOrgId) body.organizationId = emergencyOrgId;
      return JSON.stringify(body);
    },
    [isPlatformAdmin, emergencyOrgId],
  );

  const loadCampaigns = useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    if (isPlatformAdmin && orgOptions.length === 0) {
      const orgs = await proxyJson<Array<{ id: string; name: string }>>(
        "platform/organizations",
      );
      if (orgs.ok && Array.isArray(orgs.data)) {
        setOrgOptions(orgs.data.map((o) => ({ id: o.id, name: o.name })));
        if (!emergencyOrgId && orgs.data[0]?.id) setEmergencyOrgId(orgs.data[0].id);
      }
    }
    const statusPath =
      isPlatformAdmin && emergencyOrgId
        ? `campaigns/emergency-status?organizationId=${encodeURIComponent(emergencyOrgId)}`
        : "campaigns/emergency-status";
    const [res, emergency] = await Promise.all([
      proxyJson<{ campaigns: ApiCampaign[] }>("campaigns?limit=100"),
      isPlatformAdmin && !emergencyOrgId
        ? Promise.resolve({ ok: false as const, data: null, error: null })
        : proxyJson<{ active: boolean }>(statusPath),
    ]);
    if (res.ok && res.data) {
      setCampaigns(res.data.campaigns.map(mapApiCampaign));
    } else if (isLive) {
      notify(res.error ?? "Failed to load campaigns", "error");
    }
    if (emergency.ok && emergency.data) {
      setEmergencyActive(Boolean(emergency.data.active));
    }
    setLoading(false);
  }, [isLive, isPlatformAdmin, emergencyOrgId, orgOptions.length, notify]);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  useEffect(() => {
    if (!isLive || !isPlatformAdmin || !emergencyOrgId) return;
    void (async () => {
      const emergency = await proxyJson<{ active: boolean }>(
        `campaigns/emergency-status?organizationId=${encodeURIComponent(emergencyOrgId)}`,
      );
      if (emergency.ok && emergency.data) {
        setEmergencyActive(Boolean(emergency.data.active));
      }
    })();
  }, [isLive, isPlatformAdmin, emergencyOrgId]);

  useEffect(() => {
    if (!showWizard || !isLive) return;
    let cancelled = false;
    void (async () => {
      const [integRes, cliRes] = await Promise.all([
        fetch("/api/proxy/admin/integrations", { cache: "no-store" }),
        fetch("/api/proxy/caller-ids", { cache: "no-store" }),
      ]);
      if (cancelled) return;
      if (integRes.ok) {
        const json = (await integRes.json()) as {
          items?: {
            id: string;
            definitionId?: string;
            name?: string;
            category?: string;
            enabled?: boolean;
          }[];
          data?: {
            items?: {
              id: string;
              definitionId?: string;
              name?: string;
              category?: string;
              enabled?: boolean;
            }[];
          };
        };
        setSipOptions(dedupeSipOptions(json.items ?? json.data?.items ?? []));
      }
      if (cliRes.ok) {
        const json = (await cliRes.json()) as {
          data?: { items?: { id: string; e164: string; label?: string | null; enabled?: boolean }[] };
        };
        const list = (json.data?.items ?? []).filter((c) => c.enabled !== false);
        setCallerOptions(
          list.map((c) => ({
            id: c.id,
            e164: c.e164,
            label: c.label ? `${c.label} (${c.e164})` : c.e164,
          })),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showWizard, isLive]);

  // ─── Filtered list ───────────────────────────────────────────────────────────

  const visible = useMemo(() => {
    return campaigns.filter((c) => {
      const matchSearch =
        !search || c.name.toLowerCase().includes(search.toLowerCase());
      const matchState =
        stateFilter === "all" || c.state === stateFilter;
      return matchSearch && matchState;
    });
  }, [campaigns, search, stateFilter]);

  // ─── Stats ───────────────────────────────────────────────────────────────────

  const total = campaigns.length;
  const activeCount = campaigns.filter((c) => c.state === "running").length;
  const pausedCount = campaigns.filter((c) => c.state === "paused").length;
  const totalLeads = campaigns.reduce((s, c) => s + c.leads, 0);
  const totalConnected = campaigns.reduce((s, c) => s + c.answered, 0);

  // ─── Selection ───────────────────────────────────────────────────────────────

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === visible.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(visible.map((c) => c.id)));
    }
  }

  // ─── State transitions ──────────────────────────────────────────────────────

  async function applyTransition(id: string, action: "start" | "stop") {
    if (isLive) {
      const camp = campaigns.find((c) => c.id === id);
      let apiAction: string = action === "start" ? "start" : "pause";
      if (action === "start" && camp) {
        if (camp.state === "draft") apiAction = "test";
        else if (camp.state === "testing") apiAction = "activate";
        else if (camp.state === "ready" || camp.state === "paused") apiAction = "start";
      } else if (action === "stop") {
        apiAction = camp?.state === "running" ? "pause" : "stop";
      }
      const res = await proxyJson(`campaigns/${id}/action`, {
        method: "PATCH",
        body: JSON.stringify({ action: apiAction }),
      });
      if (!res.ok) notify(res.error ?? "Action failed", "error");
      else notify("Campaign updated", "success");
      await loadCampaigns();
      setConfirmAction(null);
      return;
    }
    setCampaigns((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        if (action === "start") {
          const next: Partial<Record<CampaignState, CampaignState>> = {
            draft: "testing",
            testing: "ready",
            ready: "running",
            paused: "running",
          };
          return { ...c, state: next[c.state] ?? c.state };
        } else {
          const next: Partial<Record<CampaignState, CampaignState>> = {
            running: "paused",
            paused: "stopped",
            testing: "stopped",
            ready: "stopped",
            draft: "stopped",
          };
          return { ...c, state: next[c.state] ?? c.state };
        }
      })
    );
    setConfirmAction(null);
  }

  function handleStartStop(
    id: string,
    action: "start" | "stop",
    name: string
  ) {
    if (action === "start") {
      const camp = campaigns.find((c) => c.id === id);
      if (camp?.state === "ready") {
        void (async () => {
          if (isLive) {
            const res = await proxyJson<{ ok: boolean; reasons: string[]; checks: { id: string; label: string; pass: boolean }[] }>(
              `campaigns/${id}/validate`,
            );
            if (res.ok && res.data) setPreflight(res.data);
            else {
              setPreflight({
                ok: false,
                reasons: [res.error ?? "Validation unavailable"],
                checks: [{ id: "validate", label: "Pre-flight check", pass: false }],
              });
            }
          } else {
            setPreflight({
              ok: camp.leads > 0 && Boolean(camp.dialerNumber),
              reasons: [],
              checks: [
                { id: "leads", label: "Leads in hopper", pass: camp.leads > 0 },
                { id: "caller_id", label: "Caller ID assigned", pass: Boolean(camp.dialerNumber) },
              ],
            });
          }
          setConfirmAction({ campaignId: id, action: "start", campaignName: name });
        })();
        return;
      }
      void applyTransition(id, "start");
    } else {
      setPreflight(null);
      setConfirmAction({ campaignId: id, action: "stop", campaignName: name });
    }
  }

  async function handleEmergencyStop() {
    if (isLive) {
      if (isPlatformAdmin && !emergencyOrgId) {
        notify("Select an organization for emergency stop.", "error");
        return;
      }
      const res = await proxyJson<{
        active: boolean;
        stoppedCampaignIds: string[];
        reason: string | null;
      }>("campaigns/emergency-stop", {
        method: "POST",
        body: emergencyOrgBody({
          reason: "Emergency stop from campaigns UI — new outbound frozen; active calls preserved.",
        }),
      });
      if (!res.ok) {
        notify(res.error ?? "Emergency stop failed", "error");
        return;
      }
      notify(
        `Emergency stop on. Stopped ${res.data?.stoppedCampaignIds?.length ?? 0} campaign(s). Active calls continue.`,
        "success",
      );
      setEmergencyActive(true);
      await loadCampaigns();
    } else {
      setCampaigns((prev) =>
        prev.map((c) =>
          c.state === "running"
            ? ({ ...c, state: "stopped" as CampaignState })
            : c
        )
      );
    }
    setShowEmergencyStop(false);
    setSelected(new Set());
  }

  function handleArchive(id: string) {
    if (isLive) {
      void (async () => {
        const res = await proxyJson(`campaigns/${id}`, { method: "DELETE" });
        if (!res.ok) {
          notify(res.error ?? "Delete failed", "error");
          return;
        }
        await loadCampaigns();
        notify("Campaign removed", "success");
      })();
      return;
    }
    setCampaigns((prev) => prev.filter((c) => c.id !== id));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function handleClone(id: string) {
    if (isLive) {
      notify("Clone is not available yet — create a new campaign instead.", "info");
      return;
    }
    const src = campaigns.find((c) => c.id === id);
    if (!src) return;
    const clone: ExtendedCampaign = {
      ...src,
      id: `${src.id}_clone_${Date.now()}`,
      name: `${src.name} (Copy)`,
      state: "draft",
      leads: 0,
      answered: 0,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setCampaigns((prev) => [...prev, clone]);
  }

  function handleArchiveSelected() {
    if (isLive) {
      void (async () => {
        for (const id of selected) {
          await proxyJson(`campaigns/${id}`, { method: "DELETE" });
        }
        await loadCampaigns();
        setSelected(new Set());
        notify("Selected campaigns removed", "success");
      })();
      return;
    }
    setCampaigns((prev) => prev.filter((c) => !selected.has(c.id)));
    setSelected(new Set());
  }

  // ─── Wizard ─────────────────────────────────────────────────────────────────

  function resetWizard() {
    setShowWizard(false);
    setWizardStep(1);
    setWName("");
    setWDesc("");
    setWMode("progressive");
    setWNumber("+33184990042");
    setWIntegrationId("");
    setWCallerIdId("");
    setWStartTime("09:00");
    setWEndTime("18:00");
    setWDays(new Set(["Mon", "Tue", "Wed", "Thu", "Fri"]));
    setWMaxAttempts(3);
    setWRetryDelay(30);
    setWConsentRequired(true);
    setWSuppression(true);
  }

  async function handleWizardCreate() {
    if (isLive) {
      const dayMap: Record<string, string> = {
        Mon: "mon", Tue: "tue", Wed: "wed", Thu: "thu", Fri: "fri", Sat: "sat", Sun: "sun",
      };
      const res = await proxyJson("campaigns", {
        method: "POST",
        body: JSON.stringify({
          name: wName || "Untitled Campaign",
          description: wDesc,
          dialMode: wMode === "autodial" ? "progressive" : wMode,
          maxAttempts: wMaxAttempts,
          retryDelayMin: wRetryDelay,
          callingHoursStart: wStartTime,
          callingHoursEnd: wEndTime,
          workingDays: [...wDays].map((d) => dayMap[d] ?? d.toLowerCase()),
          ...(wIntegrationId.trim() ? { integrationId: wIntegrationId.trim() } : {}),
          ...(wCallerIdId.trim() ? { callerIdId: wCallerIdId.trim() } : {}),
        }),
      });
      if (!res.ok) {
        notify(res.error ?? "Create failed", "error");
        return;
      }
      await loadCampaigns();
      resetWizard();
      notify("Campaign created", "success");
      return;
    }
    const newCamp: ExtendedCampaign = {
      id: `camp_${Date.now()}`,
      name: wName || "Untitled Campaign",
      mode: wMode,
      state: "draft",
      description: wDesc,
      leads: 0,
      answered: 0,
      dialerNumber: wNumber,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setCampaigns((prev) => [...prev, newCamp]);
    resetWizard();
  }

  function toggleDay(day: string) {
    setWDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  }

  // ─── Render helpers ─────────────────────────────────────────────────────────

  function badgeClass(state: CampaignState): React.CSSProperties {
    const styles: Record<CampaignState, React.CSSProperties> = {
      draft:     { color: "#718096", borderColor: "#71809633", background: "#71809618" },
      testing:   { color: "#3182ce", borderColor: "#3182ce33", background: "#3182ce18" },
      ready:     { color: "#2f855a", borderColor: "#2f855a33", background: "#2f855a18" },
      running:   { color: "var(--accent)", borderColor: "color-mix(in srgb, var(--accent) 40%, transparent)", background: "color-mix(in srgb, var(--accent) 10%, transparent)" },
      paused:    { color: "#b7791f", borderColor: "#b7791f33", background: "#b7791f18" },
      stopped:   { color: "#c53030", borderColor: "#c5303033", background: "#c5303018" },
      completed: { color: "#319795", borderColor: "#31979533", background: "#31979518" },
      archived:  { color: "#718096", borderColor: "#71809633", background: "#71809618" },
    };
    return styles[state] ?? {};
  }

  function actionForState(
    state: CampaignState
  ): { label: string; action: "start" | "stop" } | null {
    switch (state) {
      case "draft":    return { label: "Test",    action: "start" };
      case "testing":  return { label: "Validate", action: "start" };
      case "ready":    return { label: "Launch",  action: "start" };
      case "running":  return { label: "Pause",   action: "stop" };
      case "paused":   return { label: "Resume",  action: "start" };
      default:         return null;
    }
  }

  const STEP_LABELS = [
    "Details",
    "Dial Mode",
    "Phone",
    "Schedule",
    "Retry",
    "Compliance",
  ];

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{dict.nav.campaigns}</p>
          <h1 className={shared.heroTitle}>{demo.pageCampaigns}</h1>
          <p className={shared.heroLead}>{demo.pageCampaignsLead}</p>
        </div>
        <div className={shared.heroActions}>
          {isLive && isPlatformAdmin ? (
            <label className={styles.orgPicker}>
              <span className={styles.orgPickerLabel}>Org</span>
              <select
                value={emergencyOrgId}
                onChange={(e) => {
                  setEmergencyOrgId(e.target.value);
                }}
                aria-label="Organization for emergency stop"
              >
                {orgOptions.length === 0 ? (
                  <option value="">Loading organizations…</option>
                ) : (
                  orgOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))
                )}
              </select>
            </label>
          ) : null}
          {emergencyActive ? (
            <button
              type="button"
              className={shared.btnSecondary}
              onClick={() => {
                void (async () => {
                  if (isPlatformAdmin && !emergencyOrgId) {
                    notify("Select an organization to resume.", "error");
                    return;
                  }
                  const res = await proxyJson("campaigns/emergency-resume", {
                    method: "POST",
                    body: emergencyOrgBody(),
                  });
                  if (!res.ok) {
                    notify(res.error ?? "Resume failed", "error");
                    return;
                  }
                  setEmergencyActive(false);
                  notify("Emergency stop cleared. Start campaigns manually after preflight.", "success");
                  await loadCampaigns();
                })();
              }}
            >
              Resume dialing
            </button>
          ) : (
            <button
              type="button"
              className={shared.btnDanger}
              onClick={() => setShowEmergencyStop(true)}
              title="Stop all running campaigns"
            >
              {cp.emergencyStop?.replace("🛑 ", "") ?? "Stop all"}
            </button>
          )}
          <button
            type="button"
            className={shared.btnPrimary}
            onClick={() => setShowWizard(true)}
          >
            {cp.createCampaign?.replace("+ ", "") ?? "Create campaign"}
          </button>
          <ModuleInfo
            buttonLabel={mi.button}
            closeLabel={mi.close}
            whoLabel={mi.whoUses}
            workflowLabel={mi.workflow}
            rulesLabel={mi.rules}
            content={mi.campaigns}
          />
        </div>
      </header>

      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}
      {emergencyActive ? (
        <p className={shared.bannerLive} role="alert">
          Emergency stop is active — new outbound dialing is frozen. Active calls continue. Use Resume dialing when safe.
        </p>
      ) : null}
      {loading ? <p className={shared.heroLead}>{dict.common.loading}</p> : null}

      <div className={styles.toolbar}>
        <div className={styles.toolbarSearch}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            placeholder={cp.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={cp.searchPlaceholder}
          />
        </div>

        <div className={styles.stateFilters} role="group" aria-label="Filter by state">
          {STATES.map((s) => (
            <button
              key={s.value}
              type="button"
              className={`${styles.stateFilter}${stateFilter === s.value ? " " + styles.stateFilterActive : ""}`}
              onClick={() => setStateFilter(s.value)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Stats row ───────────────────────────────────────────────────── */}
      <div className={styles.statsRow}>
        <div className={styles.statCard}>
          <h3>Total Campaigns</h3>
          <p className={styles.statValue}>{total}</p>
        </div>
        <div className={styles.statCard}>
          <h3>Active (Running)</h3>
          <p className={styles.statValue}>{activeCount}</p>
        </div>
        <div className={styles.statCard}>
          <h3>Paused</h3>
          <p className={styles.statValue}>{pausedCount}</p>
        </div>
        <div className={styles.statCard}>
          <h3>Total Leads</h3>
          <p className={styles.statValue}>
            {totalLeads.toLocaleString()}
            <span>
              {" "}
              · {totalConnected.toLocaleString()} connected
            </span>
          </p>
        </div>
      </div>

      {/* ── Bulk action bar ──────────────────────────────────────────────── */}
      {selected.size > 0 && (
        <div className={styles.bulkBar}>
          <span>{selected.size} selected</span>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
          >
            Clear
          </button>
          <button type="button" onClick={handleArchiveSelected}>
            Archive selected
          </button>
        </div>
      )}

      {/* ── Table ───────────────────────────────────────────────────────── */}
      {visible.length === 0 ? (
        <div className={styles.emptyState}>
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
            style={{ color: "var(--muted)" }}
          >
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
          <p>No campaigns match your filters.</p>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => setShowWizard(true)}
          >
            Create your first campaign
          </button>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={
                      selected.size === visible.length && visible.length > 0
                    }
                    onChange={toggleAll}
                    aria-label="Select all"
                  />
                </th>
                <th>Campaign</th>
                <th>Dial Mode</th>
                <th>State</th>
                <th>Leads</th>
                <th>Connected</th>
                <th>Conv. Rate</th>
                <th>Phone</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => {
                const action = actionForState(c.state);
                const convRate =
                  c.leads > 0
                    ? ((c.answered / c.leads) * 100).toFixed(1) + "%"
                    : "—";
                return (
                  <tr key={c.id}>
                    <td>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={selected.has(c.id)}
                        onChange={() => toggleSelect(c.id)}
                        aria-label={`Select ${c.name}`}
                      />
                    </td>
                    <td>
                      <div className={styles.campaignName}>{c.name}</div>
                      {c.description && (
                        <p className={styles.campaignDesc}>
                          {c.description}
                        </p>
                      )}
                    </td>
                    <td>
                      <span className={styles.modeBadge}>
                        {DIAL_MODE_LABELS[c.mode as DialMode] ?? c.mode}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`${styles.badge} ${badgeClass(c.state)}`}
                      >
                        {c.state}
                      </span>
                    </td>
                    <td>{c.leads.toLocaleString()}</td>
                    <td>{c.answered.toLocaleString()}</td>
                    <td className={styles.convRate}>{convRate}</td>
                    <td
                      style={{
                        fontSize: "0.85rem",
                        color: "var(--muted)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {c.dialerNumber}
                    </td>
                    <td
                      style={{
                        fontSize: "0.82rem",
                        color: "var(--muted)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {c.createdAt}
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        {action && (
                          <button
                            type="button"
                            className={`${styles.iconBtn} ${
                              action.action === "start"
                                ? styles.startBtn
                                : styles.stopBtn
                            }`}
                            onClick={() =>
                              handleStartStop(c.id, action.action, c.name)
                            }
                            title={action.label}
                          >
                            {action.action === "start" ? "▶" : "⏸"}
                          </button>
                        )}
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => handleClone(c.id)}
                          title="Clone"
                        >
                          ⧉
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => {
                            if (isLive) {
                              notify("Campaign editor coming soon", "info");
                              return;
                            }
                            console.log("Edit campaign", c.id);
                          }}
                          title="Edit"
                          disabled={isLive}
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => handleArchive(c.id)}
                          title="Archive"
                        >
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Emergency Stop Modal ─────────────────────────────────────────── */}
      {showEmergencyStop && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="emergency-title"
        >
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2 id="emergency-title">🛑 Emergency Stop — Confirm</h2>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setShowEmergencyStop(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              <p style={{ margin: 0, lineHeight: 1.6 }}>
                This will immediately pause{" "}
                <strong>all running campaigns</strong>. No new calls will be
                placed. Agents will retain their current calls until disposition.
              </p>
              <p
                style={{
                  margin: "0.75rem 0 0",
                  color: "var(--muted)",
                  fontSize: "0.88rem",
                }}
              >
                Use this only in an emergency — for example, if a compliance
                violation is detected mid-campaign.
              </p>
            </div>
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => setShowEmergencyStop(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.emergencyStop}
                onClick={handleEmergencyStop}
              >
                🛑 Stop All Campaigns
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm start/stop modal ────────────────────────────────────── */}
      {confirmAction && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2>
                {confirmAction.action === "start"
                  ? "Launch Campaign"
                  : "Pause Campaign"}
              </h2>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setConfirmAction(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              <p style={{ margin: 0 }}>
                {confirmAction.action === "start"
                  ? `Launch "${confirmAction.campaignName}"? It will begin placing calls immediately.`
                  : `Pause "${confirmAction.campaignName}"? Active calls will continue until disposition.`}
              </p>
              {confirmAction.action === "start" && preflight ? (
                <ul className={styles.preflightList}>
                  {preflight.checks.map((check) => (
                    <li key={check.id} className={check.pass ? styles.preflightPass : styles.preflightFail}>
                      {check.pass ? "✓" : "✗"} {check.label}
                    </li>
                  ))}
                </ul>
              ) : null}
              {confirmAction.action === "start" && preflight && !preflight.ok ? (
                <p className={styles.preflightWarn}>
                  {preflight.reasons.join(" · ")}
                </p>
              ) : null}
            </div>
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => {
                  setConfirmAction(null);
                  setPreflight(null);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={confirmAction.action === "start" && preflight !== null && !preflight.ok}
                onClick={() => {
                  void applyTransition(confirmAction.campaignId, confirmAction.action);
                  setConfirmAction(null);
                  setPreflight(null);
                }}
              >
                {confirmAction.action === "start" ? "Launch" : "Pause"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Create Campaign Wizard ──────────────────────────────────────── */}
      {showWizard && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="wizard-title"
        >
          <div className={styles.modal}>
            {/* Header */}
            <div className={styles.modalHeader}>
              <h2 id="wizard-title">Create Campaign</h2>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={resetWizard}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            {/* Step indicator */}
            <div className={styles.stepIndicator} role="list">
              {([1, 2, 3, 4, 5, 6] as const).map((step, i) => (
                <div key={step} style={{ display: "contents" }}>
                  <div
                    className={`${styles.step} ${
                      wizardStep === step ? styles.stepActive : ""
                    } ${wizardStep > step ? styles.stepDone : ""}`}
                    role="listitem"
                    aria-current={wizardStep === step ? "step" : undefined}
                  >
                    <span className={styles.stepNum}>
                      {wizardStep > step ? "✓" : step}
                    </span>
                    <span>{STEP_LABELS[i]}</span>
                  </div>
                  {i < 5 && (
                    <div
                      className={styles.stepSep}
                      aria-hidden="true"
                    />
                  )}
                </div>
              ))}
            </div>

            {/* Body */}
            <div className={styles.modalBody}>
              {/* Step 1 — Name & Description */}
              {wizardStep === 1 && (
                <>
                  <div className={styles.formGroup}>
                    <label htmlFor="w-name">Campaign name *</label>
                    <input
                      id="w-name"
                      type="text"
                      value={wName}
                      onChange={(e) => setWName(e.target.value)}
                      placeholder="e.g. Q4 EMEA Outbound"
                      autoFocus
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label htmlFor="w-desc">Description</label>
                    <textarea
                      id="w-desc"
                      value={wDesc}
                      onChange={(e) => setWDesc(e.target.value)}
                      placeholder="Optional description or notes…"
                      rows={3}
                    />
                  </div>
                </>
              )}

              {/* Step 2 — Dial Mode */}
              {wizardStep === 2 && (
                <>
                  <p className={styles.formHint}>
                    Choose how calls are initiated.
                  </p>
                  <div
                    className={styles.radioGroup}
                    role="radiogroup"
                    aria-label="Dial mode"
                  >
                    {DIAL_MODES.map((mode) => (
                      <label key={mode.value} className={styles.radioItem}>
                        <input
                          type="radio"
                          name="dial-mode"
                          value={mode.value}
                          checked={wMode === mode.value}
                          onChange={() => setWMode(mode.value)}
                        />
                        <div>
                          <div className={styles.radioLabel}>{mode.label}</div>
                          <div className={styles.radioDesc}>
                            {mode.desc}
                          </div>
                          {mode.warn && (
                            <div
                              className={styles.warnBox}
                              style={{ marginTop: "0.4rem" }}
                            >
                              {mode.warn}
                            </div>
                          )}
                        </div>
                      </label>
                    ))}
                  </div>
                </>
              )}

              {/* Step 3 — Outbound telephony (optional campaign override) */}
              {wizardStep === 3 && (
                <>
                  {isLive ? (
                    <>
                      <div className={styles.formGroup}>
                        <label htmlFor="w-integration-id">SIP trunk (optional)</label>
                        <select
                          id="w-integration-id"
                          value={wIntegrationId}
                          onChange={(e) => setWIntegrationId(e.target.value)}
                        >
                          <option value="">Agent / org default</option>
                          {sipOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <p className={styles.formHint}>
                          Leave blank to use each agent&apos;s assignment, then the org default SIP.
                        </p>
                      </div>
                      <div className={styles.formGroup}>
                        <label htmlFor="w-caller-id-id">Caller ID (optional)</label>
                        <select
                          id="w-caller-id-id"
                          value={wCallerIdId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setWCallerIdId(id);
                            const match = callerOptions.find((c) => c.id === id);
                            if (match) setWNumber(match.e164);
                          }}
                        >
                          <option value="">Agent / org default</option>
                          {callerOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <p className={styles.formHint}>
                          Optional campaign pin. Manage numbers under Numbers → Caller IDs.
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className={styles.formGroup}>
                      <label htmlFor="w-number">Caller ID Number</label>
                      <select
                        id="w-number"
                        value={wNumber}
                        onChange={(e) => setWNumber(e.target.value)}
                      >
                        <option value="+33184990042">
                          +33 1 84 99 00 42 (FR — Paid demo)
                        </option>
                        <option value="+33184990043">+33 1 84 99 00 43 (FR)</option>
                        <option value="+33184990044">+33 1 84 99 00 44 (FR)</option>
                        <option value="+33184990045">+33 1 84 99 00 45 (FR)</option>
                      </select>
                      <p className={styles.formHint}>
                        Demo numbers only. Live mode uses real SIP and caller ID records.
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* Step 4 — Schedule */}
              {wizardStep === 4 && (
                <>
                  <div className={styles.formGroup}>
                    <label>Calling hours</label>
                    <div className={styles.timeRow}>
                      <div
                        className={styles.formGroup}
                        style={{ gap: "0.35rem" }}
                      >
                        <label
                          htmlFor="w-start"
                          style={{ fontSize: "0.78rem" }}
                        >
                          Start
                        </label>
                        <input
                          id="w-start"
                          type="time"
                          value={wStartTime}
                          onChange={(e) => setWStartTime(e.target.value)}
                        />
                      </div>
                      <div
                        className={styles.formGroup}
                        style={{ gap: "0.35rem" }}
                      >
                        <label
                          htmlFor="w-end"
                          style={{ fontSize: "0.78rem" }}
                        >
                          End
                        </label>
                        <input
                          id="w-end"
                          type="time"
                          value={wEndTime}
                          onChange={(e) => setWEndTime(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                  <div className={styles.formGroup}>
                    <label>Working days</label>
                    <div className={styles.daysRow}>
                      {DAYS.map((day) => (
                        <button
                          key={day}
                          type="button"
                          className={`${styles.dayToggle} ${
                            wDays.has(day) ? styles.dayToggleActive : ""
                          }`}
                          onClick={() => toggleDay(day)}
                          aria-pressed={wDays.has(day)}
                        >
                          {day}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Step 5 — Retry */}
              {wizardStep === 5 && (
                <>
                  <div className={styles.retryRow}>
                    <div className={styles.formGroup}>
                      <label htmlFor="w-max-attempts">Max attempts</label>
                      <input
                        id="w-max-attempts"
                        type="number"
                        min={1}
                        max={10}
                        value={wMaxAttempts}
                        onChange={(e) =>
                          setWMaxAttempts(Number(e.target.value))
                        }
                      />
                      <p className={styles.formHint}>1–10 attempts per lead.</p>
                    </div>
                    <div className={styles.formGroup}>
                      <label htmlFor="w-retry-delay">
                        Retry delay (min)
                      </label>
                      <input
                        id="w-retry-delay"
                        type="number"
                        min={15}
                        max={240}
                        step={15}
                        value={wRetryDelay}
                        onChange={(e) =>
                          setWRetryDelay(Number(e.target.value))
                        }
                      />
                      <p className={styles.formHint}>
                        15–240 min between attempts.
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* Step 6 — Compliance + Review */}
              {wizardStep === 6 && (
                <>
                  <div className={styles.toggleRow}>
                    <label htmlFor="w-consent">Require consent</label>
                    <div className={styles.toggle}>
                      <input
                        id="w-consent"
                        type="checkbox"
                        checked={wConsentRequired}
                        onChange={(e) =>
                          setWConsentRequired(e.target.checked)
                        }
                      />
                      <span className={styles.toggleSlider} />
                    </div>
                  </div>
                  <p className={styles.formHint}>
                    When enabled, leads without recorded consent will be skipped.
                  </p>

                  <div className={styles.toggleRow}>
                    <label htmlFor="w-suppression">
                      Apply suppression lists
                    </label>
                    <div className={styles.toggle}>
                      <input
                        id="w-suppression"
                        type="checkbox"
                        checked={wSuppression}
                        onChange={(e) => setWSuppression(e.target.checked)}
                      />
                      <span className={styles.toggleSlider} />
                    </div>
                  </div>
                  <p className={styles.formHint}>
                    Suppress Do-Not-Call and internal exclusion lists.
                  </p>

                  {/* Review summary */}
                  <div
                    style={{
                      border: "1px solid var(--line)",
                      borderRadius: "0.5rem",
                      padding: "0.75rem 1rem",
                      background:
                        "color-mix(in srgb, var(--panel) 60%, transparent)",
                    }}
                  >
                    <p
                      style={{
                        margin: "0 0 0.4rem",
                        fontWeight: 600,
                        fontSize: "0.88rem",
                      }}
                    >
                      Review
                    </p>
                    <dl
                      style={{
                        margin: 0,
                        display: "grid",
                        gridTemplateColumns: "auto 1fr",
                        gap: "0.2rem 0.75rem",
                        fontSize: "0.85rem",
                      }}
                    >
                      <dt style={{ color: "var(--muted)" }}>Name</dt>
                      <dd style={{ margin: 0 }}>
                        {wName || "Untitled"}
                      </dd>
                      <dt style={{ color: "var(--muted)" }}>Mode</dt>
                      <dd style={{ margin: 0 }}>
                        {DIAL_MODE_LABELS[wMode]}
                      </dd>
                      <dt style={{ color: "var(--muted)" }}>Phone</dt>
                      <dd style={{ margin: 0 }}>{wNumber}</dd>
                      <dt style={{ color: "var(--muted)" }}>Hours</dt>
                      <dd style={{ margin: 0 }}>
                        {wStartTime}–{wEndTime} · {[...wDays].join(", ")}
                      </dd>
                      <dt style={{ color: "var(--muted)" }}>Retries</dt>
                      <dd style={{ margin: 0 }}>
                        {wMaxAttempts} attempts / {wRetryDelay} min
                      </dd>
                    </dl>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className={styles.modalFooter}>
              {wizardStep > 1 ? (
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => setWizardStep((s) => s - 1)}
                >
                  ← Back
                </button>
              ) : (
                <div />
              )}
              {wizardStep < 6 ? (
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={() => setWizardStep((s) => s + 1)}
                >
                  Next →
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={handleWizardCreate}
                  disabled={!wName.trim()}
                >
                  Create Campaign
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
