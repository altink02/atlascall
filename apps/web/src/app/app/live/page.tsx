"use client";

import { useState, useEffect } from "react";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";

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
  { id: "a1", name: "Marie Agent", status: "on_call", campaign: "FR B2B Sales", lead: "Camille Dupont", callStart: new Date(Date.now() - 84000).toISOString(), duration: 84, disposition: null },
  { id: "a2", name: "Luc Agent", status: "available", campaign: "FR SMB Outreach", lead: "—", callStart: null, duration: 0, disposition: null },
  { id: "a3", name: "Sofia Agent", status: "break", campaign: "FR B2B Sales", lead: "—", callStart: null, duration: 0, disposition: null },
  { id: "a4", name: "Tom Agent", status: "dialing", campaign: "FR B2B Sales", lead: "Sara Hoxha", callStart: new Date(Date.now() - 5000).toISOString(), duration: 5, disposition: null },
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
  const statusColor = STATUS_COLORS[agent.status];
  return (
    <tr>
      <td>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: statusColor, flexShrink: 0 }} />
          <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{agent.name}</span>
        </div>
      </td>
      <td>
        <span style={{ display: "inline-flex", alignItems: "center", padding: "0.2rem 0.55rem", borderRadius: "999px", border: `1px solid ${statusColor}`, color: statusColor, fontSize: "0.75rem", fontWeight: 600, textTransform: "uppercase", background: `${statusColor}18` }}>
          {agent.status.replace("_", " ")}
        </span>
      </td>
      <td style={{ color: "var(--muted)", fontSize: "0.88rem" }}>{agent.campaign}</td>
      <td style={{ fontSize: "0.88rem" }}>{agent.lead}</td>
      <td style={{ fontFamily: "monospace", fontSize: "0.88rem", color: agent.callStart ? "#3b82f6" : "var(--muted)" }}>
        {agent.callStart ? new Date(agent.callStart).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}
      </td>
      <td style={{ fontFamily: "monospace", fontWeight: 700, color: agent.status === "on_call" ? "#3b82f6" : "var(--muted)", fontSize: "0.9rem" }}>
        {agent.duration > 0 ? formatDuration(agent.duration) : "—"}
      </td>
      <td style={{ fontSize: "0.85rem", color: "var(--muted)" }}>{agent.disposition || "—"}</td>
      <td>
        {agent.status === "on_call" && (
          <button style={{ padding: "0.3rem 0.6rem", borderRadius: "0.35rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.78rem" }} type="button">
            Listen
          </button>
        )}
        {agent.status === "available" && (
          <button style={{ padding: "0.3rem 0.6rem", borderRadius: "0.35rem", border: "1px solid #22c55e", background: "#22c55e18", color: "#22c55e", cursor: "pointer", fontSize: "0.78rem", fontWeight: 600 }} type="button">
            Transfer
          </button>
        )}
      </td>
    </tr>
  );
}

export default function LivePage() {
  const { locale, dict, role } = getAppContext();
  const [agents, setAgents] = useState<Agent[]>(DEMO_WALLBOARD);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  // Simulate live updates
  useEffect(() => {
    const interval = setInterval(() => {
      setAgents((prev) =>
        prev.map((a) => ({
          ...a,
          duration: a.callStart ? Math.floor((Date.now() - new Date(a.callStart).getTime()) / 1000) : 0,
        }))
      );
      setLastUpdate(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const online = agents.filter((a) => a.status !== "offline");
  const onCall = agents.filter((a) => a.status === "on_call" || a.status === "dialing");
  const available = agents.filter((a) => a.status === "available");

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/live">
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.35rem 0.75rem", borderRadius: "999px", border: "1px solid #22c55e", color: "#22c55e", fontSize: "0.8rem", fontWeight: 600 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#22c55e", animation: "pulse 2s infinite" }} />
            LIVE
          </div>
          <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
            Updated {lastUpdate.toLocaleTimeString("fr-FR")}
          </span>
        </div>
        <button
          style={{ padding: "0.45rem 1rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.85rem" }}
          onClick={() => setAgents(DEMO_WALLBOARD)}
          type="button"
        >
          🔄 Reset
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.85rem", marginBottom: "1.5rem" }}>
        {[
          { label: "Total Agents", value: agents.length },
          { label: "Online", value: online.length, color: "#22c55e" },
          { label: "On Call / Dialing", value: onCall.length, color: "#3b82f6" },
          { label: "Available", value: available.length, color: "#22c55e" },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ padding: "0.85rem", borderRadius: "0.6rem", border: "1px solid var(--line)", background: "var(--panel)", textAlign: "center" }}>
            <div style={{ fontSize: "2rem", fontWeight: 700, color: color || "var(--fg)", letterSpacing: "-0.03em" }}>{value}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em", marginTop: "0.2rem" }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Campaign Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "1.5rem" }}>
        {[
          { name: "FR B2B Sales — Paris", state: "running", active: 3, queued: 47, connected: 38, conv: 25 },
          { name: "FR SMB Outreach", state: "paused", active: 1, queued: 12, connected: 21, conv: 24 },
        ].map(({ name, state, active, queued, connected, conv }) => (
          <div key={name} style={{ padding: "0.85rem", borderRadius: "0.6rem", border: "1px solid var(--line)", background: "var(--panel)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.5rem" }}>
              <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{name}</span>
              <span style={{ fontSize: "0.75rem", padding: "0.2rem 0.5rem", borderRadius: "999px", border: `1px solid ${state === "running" ? "#22c55e" : "#f59e0b"}`, color: state === "running" ? "#22c55e" : "#f59e0b", fontWeight: 600, textTransform: "capitalize" }}>
                {state}
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.5rem" }}>
              {[
                { label: "Active", value: active },
                { label: "Queued", value: queued },
                { label: "Connected", value: connected },
                { label: "Conv%", value: `${conv}%` },
              ].map(({ label, value }) => (
                <div key={label} style={{ textAlign: "center" }}>
                  <div style={{ fontWeight: 700, fontSize: "1rem" }}>{value}</div>
                  <div style={{ fontSize: "0.68rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Live Wallboard Table */}
      <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden" }}>
        <div style={{ padding: "0.75rem 1rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>Agent Wallboard</span>
          <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>{online.length} online</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}>
            <thead>
              <tr>
                {["Agent", "Status", "Campaign", "Current Lead", "Call Start", "Duration", "Disposition", "Actions"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>
                    {h}
                  </th>
                ))}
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
    </AppShell>
  );
}
