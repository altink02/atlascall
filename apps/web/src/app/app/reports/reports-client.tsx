"use client";

import { useState, useEffect, useCallback } from "react";
import shared from "@/components/module-page.module.css";
import { ModuleInfo } from "@/components/module-info";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";
import { proxyJson, type ReportsSummary } from "@/lib/live-api";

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

export function ReportsClient({ authMode = "demo" }: { authMode?: AuthMode }) {
  const dict = useDictionary();
  const rp = dict.reportsPage;
  const demo = dict.demo;
  const mi = dict.moduleInfo;
  const isLive = authMode === "real";
  const [activeReport, setActiveReport] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState("2026-08-01");
  const [dateTo, setDateTo] = useState("2026-08-28");
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [agentData, setAgentData] = useState(AGENT_DATA);

  const loadSummary = useCallback(async () => {
    if (!isLive) return;
    const res = await proxyJson<ReportsSummary>(`reports/summary?from=${dateFrom}&to=${dateTo}`);
    if (res.ok && res.data) {
      setSummary(res.data);
      setAgentData(
        res.data.agentPerformance.map((a) => ({
          name: a.agentName,
          calls: a.calls,
          connected: a.answered,
          rate: a.connectRate,
          talkMin: a.talkMinutes,
          avgTalk: a.calls > 0 ? `${Math.floor(a.talkMinutes / a.calls)}:${String(Math.round(((a.talkMinutes / a.calls) % 1) * 60)).padStart(2, "0")}` : "0:00",
        })),
      );
    }
  }, [isLive, dateFrom, dateTo]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{rp.eyebrow}</p>
          <h1 className={shared.heroTitle}>{demo.pageReports}</h1>
          <p className={shared.heroLead}>{demo.pageReportsLead}</p>
        </div>
        <div className={shared.heroActions}>
          <input type="date" className={shared.input} value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <span className={shared.heroLead} style={{ margin: 0 }}>to</span>
          <input type="date" className={shared.input} value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          <ModuleInfo
            buttonLabel={mi.button}
            closeLabel={mi.close}
            whoLabel={mi.whoUses}
            workflowLabel={mi.workflow}
            rulesLabel={mi.rules}
            content={mi.reports}
          />
        </div>
      </header>

      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}

      {/* Report Cards */}
      {activeReport === null && (
        <>
          <div className={shared.cardGrid}>
            {REPORTS.map(({ id, name, icon, desc }) => (
              <button key={id} type="button" className={shared.card} onClick={() => setActiveReport(id)}>
                <span style={{ fontSize: "1.5rem" }}>{icon}</span>
                <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>{name}</span>
                <span style={{ fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.4 }}>{desc}</span>
              </button>
            ))}
          </div>

          {/* Scheduled Reports */}
          <h2 style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>{rp.scheduledReports}</h2>
          <div className={shared.tableScroll}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "36rem" }}>
              <thead>
                <tr>
                  {["Report", "Frequency", "Recipients", "Last Sent", "Next Due", "Status", "Actions"].map((h) => (
                    <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h === "Report" ? rp.colReport : h === "Frequency" ? rp.colFrequency : h === "Recipients" ? rp.colRecipients : h === "Last Sent" ? rp.colLastSent : h === "Next Due" ? rp.colNextDue : h === "Status" ? rp.colStatus : rp.colActions}</th>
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
                        <button className={shared.btnIcon} type="button" aria-label="Edit">✏️</button>
                        <button className={shared.btnIcon} type="button" aria-label="Delete">🗑</button>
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
          <button className={shared.btnGhost} onClick={() => setActiveReport(null)} type="button">
            ← Back to Reports
          </button>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
            <h2 style={{ margin: 0 }}>👤 Agent Performance Report</h2>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button className={shared.btnSecondary} type="button">📥 Export CSV</button>
              <button className={shared.btnSecondary} type="button">📄 Export PDF</button>
            </div>
          </div>

          <div className={shared.statsRow} style={{ marginBottom: "1.5rem" }}>
            {[
              { label: "Total Calls", value: isLive && summary ? String(summary.overview.totalCalls) : "114" },
              { label: "Total Connected", value: isLive && summary ? String(summary.overview.answered) : "31" },
              { label: "Avg Conversion", value: isLive && summary ? `${summary.overview.connectRate}%` : "27.2%" },
              { label: "Total Talk Time", value: isLive && summary ? `${summary.overview.totalTalkMinutes} min` : "355 min" },
            ].map(({ label, value }) => (
              <div key={label} className={shared.statCard}>
                <span className={shared.statValue}>{value}</span>
                <span className={shared.statLabel}>{label}</span>
              </div>
            ))}
          </div>

          <div className={shared.tableScroll}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "36rem" }}>
              <thead>
                <tr>
                  {["Agent", "Calls Made", "Connected", "Conv. Rate", "Talk Time", "Avg Talk/Call", "Actions"].map((h) => (
                    <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {agentData.map((a, i) => (
                  <tr key={a.name} style={{ borderBottom: i < agentData.length - 1 ? "1px solid var(--line)" : "none" }}>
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
                      <button className={`${shared.btnSmall} ${shared.btnSecondary}`} type="button">View Details</button>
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
          <div className={shared.tableScroll}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "42rem" }}>
              <thead>
                <tr>
                  {["Campaign", "State", "Leads", "Calls", "Connected", "Conv%", "Cost/Lead", "Revenue"].map((h) => (
                    <th key={h} style={{ textAlign: "left", padding: "0.65rem 0.85rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", fontSize: "0.75rem", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(isLive && summary ? summary.campaignPerformance : [
                  { name: "FR B2B Sales — Paris", state: "running", leads: 150, connected: 38, connectRate: 25 },
                  { name: "FR SMB Outreach", state: "paused", leads: 89, connected: 21, connectRate: 24 },
                  { name: "Q3 Enterprise", state: "ready", leads: 0, connected: 0, connectRate: 0 },
                ]).map((r, i, arr) => (
                  <tr key={r.name} style={{ borderBottom: i < arr.length - 1 ? "1px solid var(--line)" : "none" }}>
                    <td style={{ padding: "0.7rem 0.85rem", fontWeight: 600, fontSize: "0.9rem" }}>{r.name}</td>
                    <td style={{ padding: "0.7rem 0.85rem" }}>
                      <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "0.2rem 0.5rem", borderRadius: "999px", border: `1px solid ${r.state === "running" ? "#22c55e" : r.state === "paused" ? "#f59e0b" : "#8b5cf6"}`, color: r.state === "running" ? "#22c55e" : r.state === "paused" ? "#f59e0b" : "#8b5cf6", textTransform: "capitalize" }}>
                        {r.state}
                      </span>
                    </td>
                    <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem" }}>{r.leads}</td>
                    <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem" }}>{isLive ? r.connected : (r as { calls?: number }).calls ?? 0}</td>
                    <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem" }}>{r.connected}</td>
                    <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem" }}>{r.connectRate ?? (r as { rate?: number }).rate ?? 0}%</td>
                    <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem", color: "var(--muted)" }}>—</td>
                    <td style={{ padding: "0.7rem 0.85rem", fontFamily: "monospace", fontSize: "0.88rem", fontWeight: 700, color: "#22c55e" }}>—</td>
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
  );
}
