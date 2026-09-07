"use client";

import { useState, useEffect, useCallback } from "react";
import shared from "@/components/module-page.module.css";
import styles from "./live.module.css";
import { useDictionary } from "@/i18n/client-dict";
import { t } from "@/i18n/format";
import type { AuthMode } from "@/auth/session-config";
import { proxyJson, type WallboardData } from "@/lib/live-api";

type AgentStatus = "available" | "on_call" | "break" | "dialing" | "paused" | "offline" | "ready" | "wrap_up";
type Agent = {
  id: string;
  name: string;
  status: AgentStatus;
  campaign: string;
  lead: string;
  callStart: string | null;
  duration: number;
  disposition: string | null;
};

const DEMO_WALLBOARD: Agent[] = [
  { id: "a1", name: "Marie Agent", status: "on_call", campaign: "FR B2B Sales", lead: "Camille Dupont", callStart: "2026-08-28T10:00:00.000Z", duration: 84, disposition: null },
  { id: "a2", name: "Luc Agent", status: "available", campaign: "FR SMB Outreach", lead: "—", callStart: null, duration: 0, disposition: null },
  { id: "a3", name: "Sophie Agent", status: "wrap_up", campaign: "FR B2B Sales", lead: "—", callStart: null, duration: 145, disposition: null },
];

const STATUS_COLORS: Record<string, string> = {
  available: "#22c55e",
  ready: "#22c55e",
  on_call: "#3b82f6",
  break: "#f59e0b",
  paused: "#f59e0b",
  dialing: "#8b5cf6",
  wrap_up: "#6b7280",
  offline: "#374151",
};

function mapStatus(s: string): AgentStatus {
  if (s === "ready") return "available";
  if (s === "on_call") return "on_call";
  if (s === "paused") return "paused";
  if (s === "wrap_up") return "wrap_up";
  return "offline";
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function LiveAgentRow({ agent, allowUnsupportedActions }: { agent: Agent; allowUnsupportedActions: boolean }) {
  const dict = useDictionary();
  const lp = dict.livePage;
  const statusColor = STATUS_COLORS[agent.status] ?? "#6b7280";
  return (
    <tr>
      <td>
        <div className={styles.agentCell}>
          <div className={styles.statusDot} style={{ background: statusColor }} />
          <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{agent.name}</span>
        </div>
      </td>
      <td>
        <span className={styles.statusPill} style={{ borderColor: statusColor, color: statusColor, background: `${statusColor}18` }}>
          {agent.status.replace("_", " ")}
        </span>
      </td>
      <td className={styles.muted}>{agent.campaign}</td>
      <td>{agent.lead}</td>
      <td className={styles.mono} style={{ color: agent.callStart ? "var(--accent)" : undefined }} suppressHydrationWarning>
        {agent.callStart ? new Date(agent.callStart).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}
      </td>
      <td className={styles.mono} style={{ fontWeight: 700, color: agent.status === "on_call" ? "var(--accent)" : undefined }}>
        {agent.duration > 0 ? formatDuration(agent.duration) : "—"}
      </td>
      <td className={styles.muted}>{agent.disposition || "—"}</td>
      <td>
        {allowUnsupportedActions && agent.status === "on_call" ? (
          <>
            <button className={styles.rowBtn} type="button" disabled title="NOT_SUPPORTED">
              {lp.listen}
            </button>
            <button className={styles.rowBtn} type="button" disabled title="NOT_SUPPORTED">
              {lp.coach}
            </button>
          </>
        ) : null}
        {allowUnsupportedActions && agent.status === "available" ? (
          <button className={`${styles.rowBtn} ${styles.rowBtnSuccess}`} type="button" disabled title="NOT_SUPPORTED">
            {lp.transfer}
          </button>
        ) : null}
        {!allowUnsupportedActions ? (
          <span className={styles.muted} title="Whisper/barge/transfer require a media bridge">
            —
          </span>
        ) : null}
      </td>
    </tr>
  );
}

function WallTile({ agent, allowUnsupportedActions }: { agent: Agent; allowUnsupportedActions: boolean }) {
  const dict = useDictionary();
  const lp = dict.livePage;
  const statusColor = STATUS_COLORS[agent.status] ?? "#6b7280";
  return (
    <div className={`${styles.wallTile}${agent.status === "on_call" ? ` ${styles.wallTileOnCall}` : ""}`}>
      <div className={styles.wallTileHead}>
        <span className={styles.wallTileName}>{agent.name}</span>
        <span className={styles.statusPill} style={{ borderColor: statusColor, color: statusColor, background: `${statusColor}18` }}>
          {agent.status.replace("_", " ")}
        </span>
      </div>
      <div className={styles.wallTileMeta}>{agent.campaign}</div>
      <div className={`${styles.wallTileDetail} ${styles.mono}`}>{agent.duration > 0 ? formatDuration(agent.duration) : "—"} · {agent.lead}</div>
      {allowUnsupportedActions && (agent.status === "on_call" || agent.status === "dialing") ? (
        <div className={styles.wallTileActions}>
          <button className={styles.rowBtn} type="button" disabled title="NOT_SUPPORTED">
            {lp.listen}
          </button>
          <button className={styles.rowBtn} type="button" disabled title="NOT_SUPPORTED">
            {lp.coach}
          </button>
        </div>
      ) : null}
    </div>
  );
}

type Props = { authMode?: AuthMode };

export function LiveClient({ authMode = "demo" }: Props) {
  const dict = useDictionary();
  const lp = dict.livePage;
  const demo = dict.demo;
  const isLive = authMode === "real";
  const [agents, setAgents] = useState<Agent[]>(isLive ? [] : DEMO_WALLBOARD);
  const [campaignCards, setCampaignCards] = useState<{ name: string; state: string; active: number; queued: number; connected: number; conv: number }[]>([]);
  const [lastUpdate, setLastUpdate] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedOnce, setLoadedOnce] = useState(!isLive);
  const [sipOk, setSipOk] = useState<boolean | null>(null);
  const [sipDetail, setSipDetail] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isLive) return;
    const [res, healthRes] = await Promise.all([
      proxyJson<WallboardData>("live/wallboard"),
      fetch("/api/proxy/telephony/health", { cache: "no-store" }),
    ]);

    if (healthRes.ok) {
      const hj = await healthRes.json().catch(() => null);
      const data = hj?.data ?? hj;
      const ok = data?.ok === true || data?.health === "healthy";
      setSipOk(ok);
      setSipDetail(String(data?.detail ?? data?.health ?? ""));
    } else if (healthRes.status === 401 || healthRes.status === 403) {
      setSipOk(null);
      setSipDetail(null);
    } else {
      setSipOk(false);
      setSipDetail(`Telephony health HTTP ${healthRes.status}`);
    }

    if (!res.ok || !res.data) {
      setLoadError(res.error ?? "Could not load live wallboard.");
      setLoadedOnce(true);
      return;
    }

    setLoadError(null);
    setLoadedOnce(true);

    const callByAgent = new Map(
      res.data.activeCalls.filter((c) => c.agentId).map((c) => [c.agentId!, c]),
    );

    setAgents(
      res.data.agents.map((a) => {
        const call = callByAgent.get(a.userId);
        const callStart = call?.startedAt ?? null;
        const duration = callStart ? Math.floor((Date.now() - new Date(callStart).getTime()) / 1000) : 0;
        return {
          id: a.userId,
          name: a.name,
          status: mapStatus(a.status),
          campaign: a.campaignId ?? "—",
          lead: call?.leadName ?? "—",
          callStart,
          duration,
          disposition: null,
        };
      }),
    );

    setCampaignCards(
      res.data.campaigns.map((c) => ({
        name: c.name,
        state: "running",
        active: res.data!.stats.agentsOnCall,
        queued: c.queueWaiting,
        connected: c.connectedCount,
        conv: c.leadCount > 0 ? Math.round((c.connectedCount / c.leadCount) * 100) : 0,
      })),
    );
    setLastUpdate(new Date().toLocaleTimeString("fr-FR"));
  }, [isLive]);

  useEffect(() => {
    void load();
    if (!isLive) {
      const interval = setInterval(() => {
        setAgents((prev) =>
          prev.map((a) => ({
            ...a,
            duration: a.callStart ? Math.floor((Date.now() - new Date(a.callStart).getTime()) / 1000) : a.duration,
          })),
        );
        setLastUpdate(new Date().toLocaleTimeString("fr-FR"));
      }, 1000);
      return () => clearInterval(interval);
    }
    const poll = setInterval(() => void load(), 5000);
    const tick = setInterval(() => {
      setAgents((prev) =>
        prev.map((a) => ({
          ...a,
          duration: a.callStart ? Math.floor((Date.now() - new Date(a.callStart).getTime()) / 1000) : a.duration,
        })),
      );
    }, 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [isLive, load]);

  const online = agents.filter((a) => a.status !== "offline");
  const onCall = agents.filter((a) => a.status === "on_call" || a.status === "dialing");
  const available = agents.filter((a) => a.status === "available");
  const acwAlerts = agents.filter((a) => a.status === "wrap_up" && a.duration > 120).length;
  const queueDepth = campaignCards.reduce((sum, c) => sum + c.queued, 0);

  const cards = isLive
    ? campaignCards
    : [
        { name: "FR B2B Sales — Paris", state: "running", active: 3, queued: 47, connected: 38, conv: 25 },
        { name: "FR SMB Outreach", state: "paused", active: 1, queued: 12, connected: 21, conv: 24 },
      ];
  const demoQueueDepth = isLive ? queueDepth : 47;

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{lp.eyebrow}</p>
          <h1 className={shared.heroTitle}>{demo.pageLive}</h1>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.5rem" }}>
            <div className={styles.liveBadge}>
              <span className={styles.liveDot} />
              {isLive ? "LIVE API" : "LIVE"}
            </div>
            <span className={styles.muted} suppressHydrationWarning>
              {lastUpdate ? t(dict, "livePage.updated", { time: lastUpdate }) : lp.updatedDash}
            </span>
          </div>
        </div>
        <button type="button" className={shared.btnSecondary} onClick={() => (isLive ? void load() : setAgents(DEMO_WALLBOARD))}>
          {dict.common.refresh}
        </button>
      </header>

      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}
      {isLive && loadError ? (
        <p className={shared.bannerDemo} role="alert">
          {loadError}
        </p>
      ) : null}
      {isLive && sipOk === false ? (
        <p className={shared.bannerDemo} role="status">
          SIP trunk not healthy{sipDetail ? `: ${sipDetail}` : ""}. Wallboard may look empty while agents cannot dial.
        </p>
      ) : null}

      {(acwAlerts > 0 || demoQueueDepth > 30) ? (
        <div className={styles.opsAlertStrip} role="status">
          {acwAlerts > 0 ? <span className={styles.opsAlert}>{t(dict, "livePage.opsAlertAcw", { count: String(acwAlerts) })}</span> : null}
          {demoQueueDepth > 30 ? <span className={`${styles.opsAlert} ${styles.opsAlertWarn}`}>{t(dict, "livePage.opsAlertQueue", { count: String(demoQueueDepth) })}</span> : null}
        </div>
      ) : null}

      <div className={shared.statsRow}>
        {[
          { label: lp.totalAgents, value: agents.length, color: "var(--fg)" },
          { label: lp.online, value: online.length, color: "var(--success)" },
          { label: lp.onCall, value: onCall.length, color: "var(--accent)" },
          { label: lp.available, value: available.length, color: "var(--success)" },
        ].map(({ label, value, color }) => (
          <article key={label} className={shared.statCard}>
            <span className={shared.statValue} style={{ color, fontSize: "2rem" }}>{value}</span>
            <span className={shared.statLabel}>{label}</span>
          </article>
        ))}
      </div>

      <div className={styles.liveLayout}>
        <div>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>{lp.wallboard}</span>
            <span className={styles.muted}>{t(dict, "livePage.onlineCount", { count: String(online.length) })}</span>
          </div>
          <div className={styles.wallGrid}>
            {agents.length === 0 && isLive && loadedOnce && !loadError ? (
              <p className={styles.muted}>No agents reporting presence yet.</p>
            ) : null}
            {agents.map((agent) => (
              <WallTile key={agent.id} agent={agent} allowUnsupportedActions={isLive} />
            ))}
          </div>

          <div className={styles.tableWrap}>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    {[lp.totalAgents, "Status", dict.common.campaign, "Lead", "Start", "Duration", "Disposition", "Actions"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {agents.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        {!loadedOnce && isLive
                          ? dict.common.loading
                          : loadError
                            ? "Wallboard unavailable."
                            : "No agents online."}
                      </td>
                    </tr>
                  ) : (
                    agents.map((agent) => (
                      <LiveAgentRow key={agent.id} agent={agent} allowUnsupportedActions={isLive} />
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div>
          <div className={styles.campaignGrid} style={{ gridTemplateColumns: "1fr" }}>
            <div className={shared.panelHead}>
              <span className={shared.panelHeadTitle}>{lp.campaignHealth}</span>
            </div>
            {cards.length === 0 ? (
              <p className={styles.muted}>No active campaigns on the wallboard.</p>
            ) : (
              cards.map(({ name, state, active, queued, connected, conv }) => (
              <div key={name} className={styles.campaignCard}>
                <div className={styles.campaignHead}>
                  <span className={styles.campaignName}>{name}</span>
                  <span className={state === "running" ? styles.stateRunning : styles.statePaused}>{state}</span>
                </div>
                <div className={styles.miniStats}>
                  {[
                    { label: lp.active, value: active },
                    { label: lp.queued, value: queued },
                    { label: lp.connectedLabel, value: connected },
                    { label: lp.conv, value: `${conv}%` },
                  ].map(({ label, value }) => (
                    <div key={label}>
                      <div className={styles.miniStatValue}>{value}</div>
                      <div className={styles.miniStatLabel}>{label}</div>
                    </div>
                  ))}
                </div>
              </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
