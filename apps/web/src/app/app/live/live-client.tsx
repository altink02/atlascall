"use client";

import { useState, useEffect } from "react";
import shared from "@/components/module-page.module.css";
import styles from "./live.module.css";
import { useDictionary } from "@/i18n/client-dict";
import { t } from "@/i18n/format";

type AgentStatus = "available" | "on_call" | "break" | "dialing" | "paused" | "offline";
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
  { id: "a3", name: "Sofia Agent", status: "break", campaign: "FR B2B Sales", lead: "—", callStart: null, duration: 0, disposition: null },
  { id: "a4", name: "Tom Agent", status: "dialing", campaign: "FR B2B Sales", lead: "Sara Hoxha", callStart: "2026-08-28T10:01:19.000Z", duration: 5, disposition: null },
  { id: "a5", name: "Nina Agent", status: "offline", campaign: "—", lead: "—", callStart: null, duration: 0, disposition: null },
];

const STATUS_COLORS: Record<AgentStatus, string> = {
  available: "#22c55e",
  on_call: "#3b82f6",
  break: "#f59e0b",
  dialing: "#8b5cf6",
  paused: "#6b7280",
  offline: "#374151",
};

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function LiveAgentRow({ agent }: { agent: Agent }) {
  const dict = useDictionary();
  const lp = dict.livePage;
  const statusColor = STATUS_COLORS[agent.status];
  return (
    <tr>
      <td>
        <div className={styles.agentCell}>
          <div className={styles.statusDot} style={{ background: statusColor }} />
          <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{agent.name}</span>
        </div>
      </td>
      <td>
        <span
          className={styles.statusPill}
          style={{ borderColor: statusColor, color: statusColor, background: `${statusColor}18` }}
        >
          {agent.status.replace("_", " ")}
        </span>
      </td>
      <td className={styles.muted}>{agent.campaign}</td>
      <td>{agent.lead}</td>
      <td className={styles.mono} style={{ color: agent.callStart ? "var(--accent)" : undefined }} suppressHydrationWarning>
        {agent.callStart
          ? new Date(agent.callStart).toLocaleTimeString("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          : "—"}
      </td>
      <td
        className={styles.mono}
        style={{ fontWeight: 700, color: agent.status === "on_call" ? "var(--accent)" : undefined }}
      >
        {agent.duration > 0 ? formatDuration(agent.duration) : "—"}
      </td>
      <td className={styles.muted}>{agent.disposition || "—"}</td>
      <td>
        {agent.status === "on_call" && (
          <button className={styles.rowBtn} type="button">
            {lp.listen}
          </button>
        )}
        {agent.status === "available" && (
          <button className={`${styles.rowBtn} ${styles.rowBtnSuccess}`} type="button">
            {lp.transfer}
          </button>
        )}
      </td>
    </tr>
  );
}

export function LiveClient() {
  const dict = useDictionary();
  const lp = dict.livePage;
  const demo = dict.demo;
  const [agents, setAgents] = useState<Agent[]>(DEMO_WALLBOARD);
  const [lastUpdate, setLastUpdate] = useState<string>("");

  useEffect(() => {
    const tick = () => {
      setAgents((prev) =>
        prev.map((a) => ({
          ...a,
          duration: a.callStart ? Math.floor((Date.now() - new Date(a.callStart).getTime()) / 1000) : 0,
        })),
      );
      setLastUpdate(new Date().toLocaleTimeString("fr-FR"));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const online = agents.filter((a) => a.status !== "offline");
  const onCall = agents.filter((a) => a.status === "on_call" || a.status === "dialing");
  const available = agents.filter((a) => a.status === "available");

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{lp.eyebrow}</p>
          <h1 className={shared.heroTitle}>{demo.pageLive}</h1>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.5rem" }}>
            <div className={styles.liveBadge}>
              <span className={styles.liveDot} />
              LIVE
            </div>
            <span className={styles.muted} suppressHydrationWarning>
              {lastUpdate ? t(dict, "livePage.updated", { time: lastUpdate }) : lp.updatedDash}
            </span>
          </div>
        </div>
        <button type="button" className={shared.btnSecondary} onClick={() => setAgents(DEMO_WALLBOARD)}>
          {lp.reset}
        </button>
      </header>

      <div className={shared.statsRow}>
        {[
          { label: lp.totalAgents, value: agents.length, color: "var(--fg)" },
          { label: lp.online, value: online.length, color: "var(--success)" },
          { label: lp.onCall, value: onCall.length, color: "var(--accent)" },
          { label: lp.available, value: available.length, color: "var(--success)" },
        ].map(({ label, value, color }) => (
          <article key={label} className={shared.statCard}>
            <span className={shared.statValue} style={{ color, fontSize: "2rem" }}>
              {value}
            </span>
            <span className={shared.statLabel}>{label}</span>
          </article>
        ))}
      </div>

      <div className={styles.campaignGrid}>
        {[
          { name: "FR B2B Sales — Paris", state: "running" as const, active: 3, queued: 47, connected: 38, conv: 25 },
          { name: "FR SMB Outreach", state: "paused" as const, active: 1, queued: 12, connected: 21, conv: 24 },
        ].map(({ name, state, active, queued, connected, conv }) => (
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
        ))}
      </div>

      <div className={styles.tableWrap}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>{lp.wallboard}</span>
          <span className={styles.muted}>{t(dict, "livePage.onlineCount", { count: String(online.length) })}</span>
        </div>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                {["Agent", "Status", "Campaign", "Current Lead", "Call Start", "Duration", "Disposition", "Actions"].map(
                  (h) => (
                    <th key={h}>{h}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {agents.map((agent) => (
                <LiveAgentRow key={agent.id} agent={agent} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
