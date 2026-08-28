"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";

const REPORTS = [
  { id: "agent_perf", name: "Agent Performance", icon: "👤", desc: "Calls, talk time, conversions, and scores per agent" },
  { id: "campaign", name: "Campaign Performance", icon: "📞", desc: "Leads, calls, answers, conversion rate, cost per campaign" },
  { id: "lead_funnel", name: "Lead Funnel", icon: "🔍", desc: "Conversion through status stages over time" },
  { id: "call_outcomes", name: "Call Outcomes", icon: "📊", desc: "Disposition distribution and trends" },
  { id: "revenue", name: "Revenue & Sales", icon: "💶", desc: "Sales, revenue, commission tracking" },
  { id: "callbacks", name: "Callbacks Report", icon: "📅", desc: "Scheduled, completed, missed callbacks" },
  { id: "talk_time", name: "Talk Time Analysis", icon: "⏱", desc: "Average talk time, ACW, wait time per agent" },
  { id: "compliance", name: "Compliance Report", icon: "🛡", desc: "Blocks, suppression hits, consent coverage" },
];

const AGENT_DATA = [
  { name: "Marie Agent", calls: 47, connected: 14, rate: 30, talkMin: 142, avgTalk: "3:02" },
  { name: "Luc Agent", calls: 38, connected: 9, rate: 24, talkMin: 118, avgTalk: "3:06" },
  { name: "Sofia Agent", calls: 29, connected: 8, rate: 28, talkMin: 95, avgTalk: "3:17" },
];

export default function ReportsPage() {
  const { locale, dict, role } = getAppContext();
  const [activeReport, setActiveReport] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState("2026-08-01");
  const [dateTo, setDateTo] = useState("2026-08-28");

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/reports">
      <div>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
          <div>
            <h1 style={{ margin: "0 0 0.25rem" }}>Reports</h1>
            <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>
              Generate and export performance reports for your call center
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{ height: "2.4rem", padding: "0 0.65rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "var(--panel)", color: "var(--fg)", font: "inherit", fontSize: "0.85rem" }}
            />
            <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{ height: "2.4rem", padding: "0 0.65rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "var(--panel)", color: "var(--fg)", font: "inherit", fontSize: "0.85rem" }}
            />
          </div>
        </div>

        {/* Report Cards */}
        {activeReport === null && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "0.85rem", marginBottom: "1.5rem" }}>
              {REPORTS.map(({ id, name, icon, desc }) => (
                <button
                  key={id}
                  onClick={() => setActiveReport(id)}
                  style={{
                    textAlign: "left",
                    padding: "1rem",
                    borderRadius: "0.75rem",
                    border: "1px solid var(--line)",
                    background: "var(--panel)",
                    cursor: "pointer",
                    transition: "all 0.15s",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.4rem",
                  }}
                  type="button"
                >
                  <span style={{ fontSize: "1.5rem" }}>{icon}</span>
                  <span style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--fg)" }}>{name}</span>
                  <span style={{ fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.4 }}>{desc}</span>
                </button>
              ))}
            </div>

            {/* Scheduled Reports */}
            <h2 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>Scheduled Reports</h2>
            <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["Report", "Frequency", "Recipients", "Last Sent", "Next Due", "Status", "Actions"].map((h) => (
                      <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { name: "Daily Sales Summary", freq: "Daily (08:00)", recipients: "manager@atlascall.com", last: "2026-08-27 08:00", next: "2026-08-29 08:00", status: "active" },
                    { name: "Weekly Performance", freq: "Weekly (Mon)", recipients: "team@atlascall.com", last: "2026-08-25 08:00", next: "2026-09-01 08:00", status: "active" },
                    { name: "Compliance Report", freq: "Weekly (Mon)", recipients: "compliance@atlascall.com", last: "2026-08-25 08:00", next: "2026-09-01 08:00", status: "active" },
                  ].map((r, i) => (
                    <tr key={i}>
                      <td style={{ padding: "0.7rem 0.85rem", fontWeight: 600, fontSize: "0.9rem" }}>{r.name}</td>
                      <td style={{ padding: "0.7rem 0.85rem", color: "var(--muted)", fontSize: "0.85rem" }}>{r.freq}</td>
                      <td style={{ padding: "0.7rem 0.85rem", color: "var(--muted)", fontSize: "0.85rem" }}>{r.recipients}</td>
                      <td style={{ padding: "0.7rem 0.85rem", color: "var(--muted)", fontSize: "0.85rem" }}>{r.last}</td>
                      <td style={{ padding: "0.7rem 0.85rem", color: "var(--muted)", fontSize: "0.85rem" }}>{r.next}</td>
                      <td style={{ padding: "0.7rem 0.85rem" }}>
                        <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "#22c55e", background: "#22c55e18", padding: "0.2rem 0.5rem", borderRadius: "999px" }}>Active</span>
                      </td>
                      <td style={{ padding: "0.7rem 0.85rem" }}>
                        <div style={{ display: "flex", gap: "0.3rem" }}>
                          <button style={{ width: 28, height: 28, borderRadius: "0.35rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.8rem" }} type="button">✏️</button>
                          <button style={{ width: 28, height: 28, borderRadius: "0.35rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.8rem" }} type="button">🗑</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Agent Performance Report */}
        {activeReport === "agent_perf" && (
          <>
            <button
              onClick={() => setActiveReport(null)}
              style={{ marginBottom: "1rem", padding: "0.4rem 0.75rem", borderRadius: "0.4rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", font: "inherit", fontSize: "0.85rem" }}
              type="button"
            >
              ← Back to Reports
            </button>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
              <h2 style={{ margin: 0 }}>👤 Agent Performance Report</h2>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button style={{ display: "flex", alignItems: "center", gap: "0.4rem", padding: "0.4rem 0.85rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", font: "inherit", fontSize: "0.85rem", fontWeight: 600 }} type="button">
                  📥 Export CSV
                </button>
                <button style={{ display: "flex", alignItems: "center", gap: "0.4rem", padding: "0.4rem 0.85rem", borderRadius: "0.45rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", font: "inherit", fontSize: "0.85rem", fontWeight: 600 }} type="button">
                  📄 Export PDF
                </button>
              </div>
            </div>

            {/* Summary */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.75rem", marginBottom: "1.5rem" }}>
              {[
                { label: "Total Calls", value: "114" },
                { label: "Total Connected", value: "31" },
                { label: "Avg Conversion", value: "27.2%" },
                { label: "Total Talk Time", value: "355 min" },
              ].map(({ label, value }) => (
                <div key={label} style={{ padding: "0.85rem", borderRadius: "0.6rem", border: "1px solid var(--line)", background: "var(--panel)", textAlign: "center" }}>
                  <div style={{ fontSize: "1.5rem", fontWeight: 700 }}>{value}</div>
                  <div style={{ fontSize: "0.72rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em", marginTop: "0.2rem" }}>{label}</div>
                </div>
              ))}
            </div>

            {/* Table */}
            <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden", overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 600 }}>
                <thead>
                  <tr>
                    {["Agent", "Calls Made", "Connected", "Conv. Rate", "Talk Time", "Avg Talk/Call", "Actions"].map((h) => (
                      <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {AGENT_DATA.map((a, i) => (
                    <tr key={a.name} style={{ borderBottom: i < AGENT_DATA.length - 1 ? "1px solid var(--line)" : "none" }}>
                      <td style={{ padding: "0.7rem 0.85rem", fontWeight: 600 }}>{a.name}</td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace" }}>{a.calls}</td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace" }}>{a.connected}</td>
                      <td style={{ padding: "0.7rem 0.85rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <div style={{ width: 60, height: 5, borderRadius: 999, background: "var(--line)" }}>
                            <div style={{ height: "100%", borderRadius: 999, background: "var(--accent)", width: `${a.rate}%` }} />
                          </div>
                          <span style={{ fontSize: "0.85rem", fontFamily: "monospace" }}>{a.rate}%</span>
                        </div>
                      </td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace" }}>{a.talkMin} min</td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace" }}>{a.avgTalk}</td>
                      <td style={{ padding: "0.7rem 0.85rem" }}>
                        <button style={{ padding: "0.3rem 0.6rem", borderRadius: "0.35rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", fontSize: "0.78rem" }} type="button">
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Campaign Performance */}
        {activeReport === "campaign" && (
          <>
            <button onClick={() => setActiveReport(null)} style={{ marginBottom: "1rem", padding: "0.4rem 0.75rem", borderRadius: "0.4rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", font: "inherit", fontSize: "0.85rem" }} type="button">
              ← Back to Reports
            </button>
            <h2 style={{ margin: "0 0 1.25rem" }}>📞 Campaign Performance Report</h2>
            <div style={{ border: "1px solid var(--line)", borderRadius: "0.75rem", overflow: "hidden", overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}>
                <thead>
                  <tr>
                    {["Campaign", "State", "Leads", "Calls", "Connected", "Conv%", "Cost/Lead", "Revenue"].map((h) => (
                      <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { name: "FR B2B Sales — Paris", state: "running", leads: 150, calls: 98, connected: 38, rate: 25, cost: "0.82€", rev: "12 400€" },
                    { name: "FR SMB Outreach", state: "paused", leads: 89, calls: 42, connected: 21, rate: 24, cost: "1.10€", rev: "6 200€" },
                    { name: "Q3 Enterprise", state: "ready", leads: 0, calls: 0, connected: 0, rate: 0, cost: "—", rev: "0€" },
                  ].map((r, i) => (
                    <tr key={r.name} style={{ borderBottom: i < 2 ? "1px solid var(--line)" : "none" }}>
                      <td style={{ padding: "0.7rem 0.85rem", fontWeight: 600, fontSize: "0.9rem" }}>{r.name}</td>
                      <td style={{ padding: "0.7rem 0.85rem" }}>
                        <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "0.2rem 0.5rem", borderRadius: "999px", border: `1px solid ${r.state === "running" ? "#22c55e" : r.state === "paused" ? "#f59e0b" : "#8b5cf6"}`, color: r.state === "running" ? "#22c55e" : r.state === "paused" ? "#f59e0b" : "#8b5cf6", textTransform: "capitalize" }}>
                          {r.state}
                        </span>
                      </td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem" }}>{r.leads}</td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem" }}>{r.calls}</td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem" }}>{r.connected}</td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem" }}>{r.rate}%</td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem", color: "var(--muted)" }}>{r.cost}</td>
                      <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem", fontWeight: 700, color: "#22c55e" }}>{r.rev}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Generic for other reports */}
        {activeReport !== null && !["agent_perf", "campaign"].includes(activeReport) && (
          <>
            <button onClick={() => setActiveReport(null)} style={{ marginBottom: "1rem", padding: "0.4rem 0.75rem", borderRadius: "0.4rem", border: "1px solid var(--line)", background: "transparent", cursor: "pointer", font: "inherit", fontSize: "0.85rem" }} type="button">
              ← Back to Reports
            </button>
            <div style={{ padding: "3rem", textAlign: "center", color: "var(--muted)" }}>
              <div style={{ fontSize: "3rem", opacity: 0.3, marginBottom: "1rem" }}>📊</div>
              <p style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.5rem" }}>
                {REPORTS.find((r) => r.id === activeReport)?.name || "Report"}
              </p>
              <p style={{ fontSize: "0.88rem" }}>
                Full report with charts, filters, and export coming soon.
              </p>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
