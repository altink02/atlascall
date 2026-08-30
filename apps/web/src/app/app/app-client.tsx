"use client";

import Link from "next/link";
import shared from "@/components/module-page.module.css";
import styles from "./app.module.css";
import local from "./app-client.module.css";
import { useDictionary } from "@/i18n/client-dict";

const HOURS = ["08", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18"];
const CALLS_DATA = [3, 12, 24, 31, 18, 8, 28, 35, 22, 15, 6];
const TALK_DATA = [5, 18, 32, 45, 22, 10, 38, 48, 30, 20, 8];
const maxCalls = Math.max(...CALLS_DATA);
const maxTalk = Math.max(...TALK_DATA);

export function AppClient() {
  const dict = useDictionary();
  const d = dict.dashboard;
  const nav = dict.nav;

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

  const stats = [
    { label: d.statAgentsOnline, value: "3 / 10", sub: d.statAgentsSub },
    { label: d.statDids, value: "1 / 5", sub: d.statDidsSub },
    { label: d.statMinutes, value: "2,847", sub: d.statMinutesSub },
    { label: d.statCallsToday, value: "248", sub: d.statCallsSub },
    { label: d.statConnected, value: "61", sub: d.statConnectedSub },
    { label: d.statRevenue, value: "1,240 €", sub: d.statRevenueSub },
  ];

  return (
    <div className={shared.page}>
      {/* Page header + primary actions */}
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

      <div className={local.liveStrip}>
        <span className={local.liveDot} aria-hidden="true" />
        <span>{d.agentsActive}</span>
      </div>

      <div className={shared.compactStats}>
        {stats.map(({ label, value, sub }) => (
          <div key={label} className={shared.compactStat}>
            <span className={shared.compactStatValue}>{value}</span>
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
            <span className={local.chartSubtitle}>{d.today}</span>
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
              {[
                { name: "Marie Agent", calls: 47, rate: 30 },
                { name: "Luc Agent", calls: 38, rate: 24 },
                { name: "Sofia Agent", calls: 29, rate: 28 },
              ].map(({ name, calls, rate }) => (
                <div key={name} className={local.agentRow}>
                  <div className={local.agentAvatar}>{name.charAt(0)}</div>
                  <div className={local.agentInfo}>
                    <div className={local.agentName}>{name}</div>
                    <div className={local.agentMeta}>{calls} {d.callsTodayLabel}</div>
                  </div>
                  <div className={local.agentProgress}>
                    <div className={local.progressBar}>
                      <div className={local.progressFill} style={{ width: `${rate}%` }} />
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
              {[
                { name: "FR B2B Sales — Paris", state: "running", leads: 150, rate: 25 },
                { name: "FR SMB Outreach", state: "paused", leads: 89, rate: 24 },
              ].map(({ name, state, leads, rate }) => (
                <div key={name} className={local.campaignRow}>
                  <div className={local.campaignInfo}>
                    <div className={local.campaignName}>{name}</div>
                    <div className={local.campaignMeta}>{leads} leads</div>
                  </div>
                  <div className={local.campaignStats}>
                    <span className={local.campaignRate}>{rate}%</span>
                    <span className={state === "running" ? shared.badgeSuccess : shared.badgeWarn}>{state}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <section className={local.section}>
        <div className={local.sectionHeader}>
          <h2>{d.recentActivity}</h2>
        </div>
        <div className={styles.activityList}>
          {[
            { text: <><strong>Marie Agent</strong> connected with <strong>Camille Dupont</strong> · 2m 22s</>, time: "2 min ago" },
            { text: <><strong>Callback</strong> scheduled: <strong>Jonas Berg</strong> tomorrow 10:00</>, time: "8 min ago" },
            { text: <><strong>Sale</strong> created: <strong>3,200 €</strong></>, time: "12 min ago" },
            { text: <><strong>Campaign FR B2B</strong> exceeded 100 connected calls</>, time: "34 min ago" },
          ].map(({ text, time }, i) => (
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
