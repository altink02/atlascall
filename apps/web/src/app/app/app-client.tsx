"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import shared from "@/components/module-page.module.css";
import styles from "./app.module.css";
import local from "./app-client.module.css";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";
import { proxyJson, type ReportsSummary } from "@/lib/live-api";
import { DEMO_AGENTS, DEMO_CAMPAIGNS } from "@/demo/seed";

const HOURS = ["08", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18"];
const CALLS_DATA = [3, 12, 24, 31, 18, 8, 28, 35, 22, 15, 6];
const TALK_DATA = [5, 18, 32, 45, 22, 10, 38, 48, 30, 20, 8];
const maxCalls = Math.max(...CALLS_DATA);
const maxTalk = Math.max(...TALK_DATA);

type Props = { authMode: AuthMode };

export function AppClient({ authMode }: Props) {
  const dict = useDictionary();
  const d = dict.dashboard;
  const nav = dict.nav;
  const isLive = authMode === "real";
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [loading, setLoading] = useState(isLive);

  useEffect(() => {
    if (!isLive) return;
    const to = new Date().toISOString().slice(0, 10);
    const from = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    void (async () => {
      setLoading(true);
      const res = await proxyJson<ReportsSummary>(`reports/summary?from=${from}&to=${to}`);
      if (res.ok && res.data) setSummary(res.data);
      setLoading(false);
    })();
  }, [isLive]);

  const quickLinks = [
    { href: "/app/autodialer", label: nav.autodialer, desc: d.moduleDescAutodialer },
    { href: "/app/agent", label: nav.agentDesktop, desc: d.moduleDescAgent },
    { href: "/app/leads", label: nav.leads, desc: d.moduleDescLeads },
    { href: "/app/campaigns", label: nav.campaigns, desc: d.moduleDescCampaigns },
    { href: "/app/sales", label: nav.sales, desc: d.moduleDescSales },
    { href: "/app/compliance", label: nav.compliance, desc: d.moduleDescCompliance },
    { href: "/app/live", label: nav.live, desc: d.moduleDescLive },
    { href: "/app/reports", label: nav.reports, desc: d.moduleDescReports },
  ];

  const stats = isLive && summary
    ? [
        { label: d.statCallsToday, value: String(summary.overview.totalCalls), sub: d.statCallsSub },
        { label: d.statConnected, value: String(summary.overview.answered), sub: d.statConnectedSub },
        { label: d.statMinutes, value: String(summary.overview.totalTalkMinutes), sub: d.statMinutesSub },
        { label: d.statDids, value: String(summary.overview.activeCampaigns), sub: d.statDidsSub },
        { label: d.statAgentsOnline, value: String(summary.agentPerformance.length), sub: d.statAgentsSub },
        { label: d.statRevenue, value: `${summary.overview.connectRate}%`, sub: d.statRevenueSub },
      ]
    : [
        { label: d.statAgentsOnline, value: "3 / 10", sub: d.statAgentsSub },
        { label: d.statDids, value: "1 / 5", sub: d.statDidsSub },
        { label: d.statMinutes, value: "2,847", sub: d.statMinutesSub },
        { label: d.statCallsToday, value: "248", sub: d.statCallsSub },
        { label: d.statConnected, value: "61", sub: d.statConnectedSub },
        { label: d.statRevenue, value: "1,240 €", sub: d.statRevenueSub },
      ];

  const agentRows = isLive && summary?.agentPerformance.length
    ? summary.agentPerformance.slice(0, 5).map((a) => ({
        name: a.agentName,
        calls: a.calls,
        rate: a.connectRate,
      }))
    : [
        { name: "Marie Agent", calls: 47, rate: 30 },
        { name: "Luc Agent", calls: 38, rate: 24 },
        { name: "Sofia Agent", calls: 29, rate: 28 },
      ];

  const campaignRows = isLive && summary?.campaignPerformance.length
    ? summary.campaignPerformance.filter((c) => c.state === "running" || c.state === "paused").slice(0, 4)
    : DEMO_CAMPAIGNS.map((c) => ({
        name: c.name,
        state: c.state,
        leads: c.leads,
        connectRate: c.leads ? Math.round((c.answered / c.leads) * 100) : 0,
      }));

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{nav.dashboard}</p>
          <h1 className={shared.heroTitle}>{d.welcome}</h1>
          <p className={shared.heroLead}>{d.subtitle}</p>
        </div>
        <div className={shared.heroActions}>
          <Link href="/app/autodialer" className={shared.btnPrimary}>
            {d.openAutodialer}
          </Link>
          <Link href="/app/agent" className={shared.btnSecondary}>
            {d.agentDesktop}
          </Link>
          <Link href="/app/live" className={shared.btnGhost}>
            {d.viewLive}
          </Link>
        </div>
      </header>

      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}
      {!isLive ? <p className={shared.bannerDemo}>{dict.common.demoBanner}</p> : null}

      <div className={local.liveStrip}>
        <span className={local.liveDot} aria-hidden="true" />
        <span>{isLive && !loading ? d.agentsActive : `${DEMO_AGENTS.filter((a) => a.status !== "break").length} ${d.agentsActive}`}</span>
      </div>

      <div className={shared.compactStats}>
        {stats.map(({ label, value, sub }) => (
          <div key={label} className={shared.compactStat}>
            <span className={shared.compactStatValue}>{loading && isLive ? "…" : value}</span>
            <span className={shared.compactStatLabel}>{label}</span>
            <span className={local.statSub}>{sub}</span>
          </div>
        ))}
      </div>

      <section className={local.section}>
        <div className={local.sectionHeader}>
          <h2>{d.exploreModules}</h2>
        </div>
        <div className={local.moduleGrid}>
          {quickLinks.map(({ href, label, desc }) => (
            <Link key={href} href={href} className={local.moduleCard}>
              <div className={local.moduleInfo}>
                <div className={local.moduleLabel}>{label}</div>
                <div className={local.moduleDesc}>{desc}</div>
              </div>
              <span className={local.moduleArrow} aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>

      <div className={local.chartsRow}>
        <div className={local.chartCard}>
          <div className={local.chartHeader}>
            <h3>{d.callsPerHour}</h3>
            <span className={local.chartSubtitle}>{isLive ? d.today : `${d.today} · ${dict.common.modeDemo}`}</span>
          </div>
          <div className={styles.chartArea}>
            <div className={styles.chartBars}>
              {CALLS_DATA.map((v, i) => (
                <div key={i} className={styles.chartBar} style={{ height: `${(v / maxCalls) * 100}%` }} title={`${v} @ ${HOURS[i]}h`} />
              ))}
            </div>
            <div className={styles.chartLabels}>
              {HOURS.map((h) => <span key={h} className={styles.chartLabel}>{h}h</span>)}
            </div>
          </div>
        </div>
        <div className={local.chartCard}>
          <div className={local.chartHeader}>
            <h3>{d.talkTimePerHour}</h3>
            <span className={local.chartSubtitle}>{dict.common.minutes}</span>
          </div>
          <div className={styles.chartArea}>
            <div className={styles.chartBars}>
              {TALK_DATA.map((v, i) => (
                <div key={i} className={styles.chartBar} style={{ height: `${(v / maxTalk) * 100}%` }} />
              ))}
            </div>
            <div className={styles.chartLabels}>
              {HOURS.map((h) => <span key={h} className={styles.chartLabel}>{h}h</span>)}
            </div>
          </div>
        </div>
      </div>

      <div className={local.bottomRow}>
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>{d.agentPerformance}</span>
          </div>
          <div className={shared.panelBody}>
            <div className={local.agentList}>
              {agentRows.map(({ name, calls, rate }) => (
                <div key={name} className={local.agentRow}>
                  <div className={local.agentAvatar}>{name.charAt(0)}</div>
                  <div className={local.agentInfo}>
                    <div className={local.agentName}>{name}</div>
                    <div className={local.agentMeta}>{calls} {d.callsTodayLabel}</div>
                  </div>
                  <div className={local.agentProgress}>
                    <div className={local.progressBar}>
                      <div className={local.progressFill} style={{ width: `${Math.min(rate, 100)}%` }} />
                    </div>
                    <span className={local.progressLabel}>{rate}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>{d.activeCampaigns}</span>
            <Link href="/app/campaigns" className={local.panelLink}>{d.manage}</Link>
          </div>
          <div className={shared.panelBody}>
            <div className={local.campaignList}>
              {campaignRows.map((row) => {
                const name = "name" in row ? row.name : (row as { name: string }).name;
                const state = row.state;
                const leads = "leads" in row ? row.leads : 0;
                const rate = "connectRate" in row ? row.connectRate : ("answered" in row ? Math.round(((row as { answered: number; leads: number }).answered / (row as { leads: number }).leads) * 100) : 0);
                return (
                  <div key={name} className={local.campaignRow}>
                    <div className={local.campaignInfo}>
                      <div className={local.campaignName}>{name}</div>
                      <div className={local.campaignMeta}>{leads} {d.leadsUnit}</div>
                    </div>
                    <div className={local.campaignStats}>
                      <span className={local.campaignRate}>{rate}%</span>
                      <span className={state === "running" ? shared.badgeSuccess : shared.badgeWarn}>{state}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <section className={local.section}>
        <div className={local.sectionHeader}>
          <h2>{d.recentActivity}</h2>
        </div>
        <div className={styles.activityList}>
          {(isLive && summary
            ? [
                { text: <><strong>{summary.overview.totalCalls}</strong> calls in selected period</>, time: d.today },
                { text: <><strong>{summary.overview.activeCampaigns}</strong> active campaigns</>, time: d.today },
              ]
            : [
                { text: <><strong>Marie Agent</strong> connected with <strong>Camille Dupont</strong> · 2m 22s</>, time: "2 min ago" },
                { text: <><strong>Callback</strong> scheduled: <strong>Jonas Berg</strong> tomorrow 10:00</>, time: "8 min ago" },
                { text: <><strong>Sale</strong> created: <strong>3,200 €</strong></>, time: "12 min ago" },
                { text: <><strong>Campaign FR B2B</strong> exceeded 100 connected calls</>, time: "34 min ago" },
              ]
          ).map(({ text, time }, i) => (
            <div key={i} className={styles.activityItem}>
              <div className={styles.activityContent}>
                <p className={styles.activityText}>{text}</p>
                <span className={styles.activityTime}>{time}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
