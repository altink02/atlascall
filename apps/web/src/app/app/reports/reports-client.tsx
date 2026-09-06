"use client";

import { useState, useEffect, useCallback } from "react";
import shared from "@/components/module-page.module.css";
import { ModuleInfo } from "@/components/module-info";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";
import { proxyJson, type ReportsSummary } from "@/lib/live-api";
import styles from "./reports.module.css";

const REPORTS = [
  { id: "agent_perf", name: "Agent Performance", icon: "👤", desc: "Calls, talk time, conversions, and scores per agent" },
  { id: "campaign", name: "Campaign Performance", icon: "📞", desc: "Leads, calls, answers, conversion rate, cost per campaign" },
  { id: "lead_funnel", name: "Lead Funnel", icon: "🔍", desc: "Conversion through status stages over time" },
  { id: "call_outcomes", name: "Call Outcomes", icon: "📊", desc: "Disposition distribution and trends" },
  { id: "revenue", name: "Margin & usage charges", icon: "💶", desc: "Sell vs buy from CDR charges — wallet source of truth" },
  { id: "callbacks", name: "Callbacks Report", icon: "📅", desc: "Scheduled, completed, missed callbacks" },
  { id: "talk_time", name: "Talk Time Analysis", icon: "⏱", desc: "Average talk time per agent from CDR" },
  { id: "compliance", name: "Compliance Report", icon: "🛡", desc: "DNC blocks and suppression list size" },
];

const AGENT_DATA = [
  { name: "Marie Agent", calls: 47, connected: 14, rate: 30, talkMin: 142, avgTalk: "3:02" },
  { name: "Luc Agent", calls: 38, connected: 9, rate: 24, talkMin: 118, avgTalk: "3:06" },
  { name: "Sofia Agent", calls: 29, connected: 8, rate: 28, talkMin: 95, avgTalk: "3:17" },
];

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function defaultDateRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 30);
  return { from: isoDate(from), to: isoDate(to) };
}

function formatAvgTalk(avgTalkSec: number) {
  const m = Math.floor(avgTalkSec / 60);
  const s = avgTalkSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function stateBadgeClass(state: string) {
  if (state === "running") return styles.badgeRunning;
  if (state === "paused") return styles.badgePaused;
  return styles.badgeReady;
}

export function ReportsClient({ authMode = "demo" }: { authMode?: AuthMode }) {
  const dict = useDictionary();
  const rp = dict.reportsPage;
  const demo = dict.demo;
  const mi = dict.moduleInfo;
  const isLive = authMode === "real";
  const initialRange = defaultDateRange();
  const [activeReport, setActiveReport] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState(initialRange.from);
  const [dateTo, setDateTo] = useState(initialRange.to);
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [agentData, setAgentData] = useState(AGENT_DATA);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    if (!isLive) return;
    setLoadError(null);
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
          avgTalk: formatAvgTalk(a.avgTalkSec ?? (a.calls > 0 ? Math.round((a.talkMinutes * 60) / a.calls) : 0)),
        })),
      );
    } else {
      setLoadError(res.error ?? "Failed to load reports");
    }
  }, [isLive, dateFrom, dateTo]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  function exportAgentsCsv() {
    const q = `from=${encodeURIComponent(dateFrom)}&to=${encodeURIComponent(dateTo)}`;
    window.open(`/api/proxy/reports/export/agents.csv?${q}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{rp.eyebrow}</p>
          <h1 className={shared.heroTitle}>{demo.pageReports}</h1>
          <p className={shared.heroLead}>{demo.pageReportsLead}</p>
        </div>
        <div className={`${shared.heroActions} ${styles.dateRange}`}>
          <input type="date" className={shared.input} value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="From date" />
          <span className={styles.dateSep}>to</span>
          <input type="date" className={shared.input} value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="To date" />
          {isLive ? (
            <button
              type="button"
              className={shared.btnGhost}
              onClick={() => {
                const q = `from=${encodeURIComponent(dateFrom)}&to=${encodeURIComponent(dateTo)}`;
                window.open(`/api/proxy/reports/export/calls.csv?${q}`, "_blank", "noopener,noreferrer");
              }}
            >
              Export CDR CSV
            </button>
          ) : null}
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
      {loadError ? <p className={shared.bannerLive} style={{ borderColor: "var(--danger, #c44)" }}>{loadError}</p> : null}

      {activeReport === null && (
        <>
          <div className={shared.cardGrid}>
            {REPORTS.map(({ id, name, icon, desc }) => (
              <button key={id} type="button" className={shared.card} onClick={() => setActiveReport(id)}>
                <span className={styles.cardIcon}>{icon}</span>
                <span className={styles.cardTitle}>{name}</span>
                <span className={styles.cardDesc}>{desc}</span>
              </button>
            ))}
          </div>

          {!isLive ? (
            <>
              <h2 className={styles.sectionTitle}>{rp.scheduledReports}</h2>
              <p className={styles.emptyText} style={{ marginBottom: 12 }}>
                Demo preview only — scheduled email digests are not sent in live mode yet.
              </p>
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {[
                        { key: "Report", label: rp.colReport },
                        { key: "Frequency", label: rp.colFrequency },
                        { key: "Recipients", label: rp.colRecipients },
                        { key: "Last Sent", label: rp.colLastSent },
                        { key: "Next Due", label: rp.colNextDue },
                        { key: "Status", label: rp.colStatus },
                      ].map(({ key, label }) => (
                        <th key={key}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { name: "Daily Sales Summary", freq: "Daily (08:00)", recipients: "manager@example.com", last: "—", next: "—" },
                      { name: "Weekly Performance", freq: "Weekly (Mon)", recipients: "team@example.com", last: "—", next: "—" },
                    ].map((r) => (
                      <tr key={r.name}>
                        <td className={styles.tdStrong}>{r.name}</td>
                        <td className={styles.tdMuted}>{r.freq}</td>
                        <td className={styles.tdMuted}>{r.recipients}</td>
                        <td className={styles.tdMuted}>{r.last}</td>
                        <td className={styles.tdMuted}>{r.next}</td>
                        <td><span className={styles.badgePaused}>Demo</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <h2 className={styles.sectionTitle}>{rp.scheduledReports}</h2>
              <p className={styles.emptyText}>
                Scheduled email digests are not configured yet. Use Export CDR CSV or open a report card for live numbers.
              </p>
            </>
          )}
        </>
      )}

      {activeReport === "agent_perf" && (
        <>
          <button className={shared.btnGhost} onClick={() => setActiveReport(null)} type="button">
            ← Back to Reports
          </button>
          <div className={styles.reportHead}>
            <h2>👤 Agent Performance Report</h2>
            <div className={styles.reportActions}>
              {isLive ? (
                <button className={shared.btnSecondary} type="button" onClick={exportAgentsCsv}>
                  Export CSV
                </button>
              ) : null}
            </div>
          </div>

          <div className={`${shared.statsRow} ${styles.statsSpaced}`}>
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
            <table className={styles.table}>
              <thead>
                <tr>
                  {["Agent", "Calls Made", "Connected", "Conv. Rate", "Talk Time", "Avg Talk/Call"].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {agentData.map((a) => (
                  <tr key={a.name}>
                    <td className={styles.tdStrong}>{a.name}</td>
                    <td className={styles.tdMono}>{a.calls}</td>
                    <td className={styles.tdMono}>{a.connected}</td>
                    <td>
                      <div className={styles.rateWrap}>
                        <div className={styles.rateBar}>
                          <div className={styles.rateFill} style={{ width: `${a.rate}%` }} />
                        </div>
                        <span className={styles.rateValue}>{a.rate}%</span>
                      </div>
                    </td>
                    <td className={styles.tdMono}>{a.talkMin} min</td>
                    <td className={styles.tdMono}>{a.avgTalk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeReport === "campaign" && (
        <>
          <button className={shared.btnGhost} onClick={() => setActiveReport(null)} type="button">
            ← Back to Reports
          </button>
          <h2 className={styles.reportTitle}>📞 Campaign Performance Report</h2>
          <div className={shared.tableScroll}>
            <table className={`${styles.table} ${styles.tableWide}`}>
              <thead>
                <tr>
                  {["Campaign", "State", "Leads", "Calls", "Connected", "Conv%"].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(isLive && summary ? summary.campaignPerformance : [
                  { name: "FR B2B Sales — Paris", state: "running", leads: 150, calls: 40, connected: 38, connectRate: 25 },
                  { name: "FR SMB Outreach", state: "paused", leads: 89, calls: 22, connected: 21, connectRate: 24 },
                ]).map((r) => (
                  <tr key={r.name}>
                    <td className={styles.tdStrong}>{r.name}</td>
                    <td><span className={stateBadgeClass(r.state)}>{r.state}</span></td>
                    <td className={styles.tdMono}>{r.leads}</td>
                    <td className={styles.tdMono}>{"calls" in r ? r.calls : r.connected}</td>
                    <td className={styles.tdMono}>{r.connected}</td>
                    <td className={styles.tdMono}>{r.connectRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeReport === "call_outcomes" && (
        <>
          <button className={shared.btnGhost} onClick={() => setActiveReport(null)} type="button">
            ← Back to Reports
          </button>
          <h2 className={styles.reportTitle}>📊 Call Outcomes</h2>
          {!isLive ? (
            <p className={styles.emptyText}>Demo mode — switch to live for real dispositions.</p>
          ) : !summary?.dispositions?.length ? (
            <p className={styles.emptyText}>No dispositions in this date range.</p>
          ) : (
            <div className={shared.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    {["Disposition", "Count", "Share"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {summary.dispositions.map((row) => {
                    const total = summary.overview.totalCalls || 1;
                    const share = Math.round((row.count / total) * 100);
                    return (
                      <tr key={row.disposition}>
                        <td className={styles.tdStrong}>{row.disposition}</td>
                        <td className={styles.tdMono}>{row.count}</td>
                        <td className={styles.tdMono}>{share}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeReport === "lead_funnel" && (
        <>
          <button className={shared.btnGhost} onClick={() => setActiveReport(null)} type="button">
            ← Back to Reports
          </button>
          <h2 className={styles.reportTitle}>🔍 Lead Funnel</h2>
          {!isLive ? (
            <p className={styles.emptyText}>Demo mode — switch to live for lead status counts.</p>
          ) : !summary?.leadFunnel?.length ? (
            <p className={styles.emptyText}>No leads for this tenant.</p>
          ) : (
            <div className={shared.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    {["Status", "Count"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {summary.leadFunnel.map((row) => (
                    <tr key={row.status}>
                      <td className={styles.tdStrong}>{row.status}</td>
                      <td className={styles.tdMono}>{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeReport === "callbacks" && (
        <>
          <button className={shared.btnGhost} onClick={() => setActiveReport(null)} type="button">
            ← Back to Reports
          </button>
          <h2 className={styles.reportTitle}>📅 Callbacks Report</h2>
          {!isLive ? (
            <p className={styles.emptyText}>Demo mode — switch to live for callback stats.</p>
          ) : !summary?.callbacks ? (
            <p className={styles.emptyText}>No callback data.</p>
          ) : (
            <>
              <div className={`${shared.statsRow} ${styles.statsSpaced}`}>
                {[
                  { label: "Total", value: String(summary.callbacks.total) },
                  { label: "Scheduled", value: String(summary.callbacks.scheduled) },
                  { label: "Completed", value: String(summary.callbacks.completed) },
                  { label: "Missed", value: String(summary.callbacks.missed) },
                ].map(({ label, value }) => (
                  <div key={label} className={shared.statCard}>
                    <span className={shared.statValue}>{value}</span>
                    <span className={shared.statLabel}>{label}</span>
                  </div>
                ))}
              </div>
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {["Status", "Count"].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summary.callbacks.byStatus.map((row) => (
                      <tr key={row.status}>
                        <td className={styles.tdStrong}>{row.status}</td>
                        <td className={styles.tdMono}>{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {activeReport === "talk_time" && (
        <>
          <button className={shared.btnGhost} onClick={() => setActiveReport(null)} type="button">
            ← Back to Reports
          </button>
          <h2 className={styles.reportTitle}>⏱ Talk Time Analysis</h2>
          {!isLive ? (
            <p className={styles.emptyText}>Demo mode — switch to live for talk-time from CDR.</p>
          ) : (
            <div className={shared.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    {["Agent", "Calls", "Talk minutes", "Avg talk/call"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(summary?.agentPerformance ?? []).map((a) => (
                    <tr key={a.agentId}>
                      <td className={styles.tdStrong}>{a.agentName}</td>
                      <td className={styles.tdMono}>{a.calls}</td>
                      <td className={styles.tdMono}>{a.talkMinutes}</td>
                      <td className={styles.tdMono}>{formatAvgTalk(a.avgTalkSec ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeReport === "compliance" && (
        <>
          <button className={shared.btnGhost} onClick={() => setActiveReport(null)} type="button">
            ← Back to Reports
          </button>
          <h2 className={styles.reportTitle}>🛡 Compliance Report</h2>
          {!isLive ? (
            <p className={styles.emptyText}>Demo mode — switch to live for DNC/suppression counts.</p>
          ) : !summary?.compliance ? (
            <p className={styles.emptyText}>No compliance data.</p>
          ) : (
            <div className={`${shared.statsRow} ${styles.statsSpaced}`}>
              {[
                { label: "Suppression entries", value: String(summary.compliance.suppressionEntries) },
                { label: "DNC blocks (range)", value: String(summary.compliance.dncBlockedCalls) },
              ].map(({ label, value }) => (
                <div key={label} className={shared.statCard}>
                  <span className={shared.statValue}>{value}</span>
                  <span className={shared.statLabel}>{label}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeReport === "revenue" && (
        <>
          <button className={shared.btnGhost} onClick={() => setActiveReport(null)} type="button">
            ← Back to Reports
          </button>
          <h2 className={styles.reportTitle}>💶 Margin & usage charges</h2>
          {!isLive ? (
            <p className={styles.emptyText}>Switch to live mode to see real CDR sell/buy/margin.</p>
          ) : !summary?.margin ? (
            <p className={styles.emptyText}>No margin data for this range.</p>
          ) : (
            <>
              <div className={`${shared.statsRow} ${styles.statsSpaced}`}>
                {[
                  { label: "Sell (charged)", value: `€${(summary.margin.sellCents / 100).toFixed(2)}` },
                  { label: "Buy (provider)", value: `€${(summary.margin.buyCents / 100).toFixed(2)}` },
                  { label: "Margin", value: `€${(summary.margin.marginCents / 100).toFixed(2)}` },
                  { label: "Margin %", value: `${summary.margin.marginPct}%` },
                ].map(({ label, value }) => (
                  <div key={label} className={shared.statCard}>
                    <span className={shared.statValue}>{value}</span>
                    <span className={shared.statLabel}>{label}</span>
                  </div>
                ))}
              </div>
              <div className={shared.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {["Campaign", "Calls", "Sell", "Buy", "Margin"].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summary.margin.byCampaign.map((row) => (
                      <tr key={row.campaignId}>
                        <td className={styles.tdStrong}>{row.campaignName}</td>
                        <td className={styles.tdMono}>{row.calls}</td>
                        <td className={styles.tdMono}>€{(row.sellCents / 100).toFixed(2)}</td>
                        <td className={styles.tdMono}>€{(row.buyCents / 100).toFixed(2)}</td>
                        <td className={styles.tdRevenue}>€{(row.marginCents / 100).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
