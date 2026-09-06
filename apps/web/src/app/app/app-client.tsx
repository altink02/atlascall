"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import shared from "@/components/module-page.module.css";
import styles from "./app.module.css";
import local from "./app-client.module.css";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";
import { proxyJson, type ReportsSummary } from "@/lib/live-api";
import { appHref, type AppBasePath } from "@/lib/nav/app-base-path";
import { DEMO_AGENTS, DEMO_CAMPAIGNS } from "@/demo/seed";
import type { RoleCode } from "@atlascall/rbac";

const HOURS = ["08", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18"];
const CALLS_DATA = [3, 12, 24, 31, 18, 8, 28, 35, 22, 15, 6];
const TALK_DATA = [5, 18, 32, 45, 22, 10, 38, 48, 30, 20, 8];
const maxCalls = Math.max(...CALLS_DATA);
const maxTalk = Math.max(...TALK_DATA);

type Props = {
  authMode: AuthMode;
  role: RoleCode;
  basePath: AppBasePath;
};

export function AppClient({ authMode, role, basePath }: Props) {
  const dict = useDictionary();
  const d = dict.dashboard;
  const nav = dict.nav;
  const isLive = authMode === "real";
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [loading, setLoading] = useState(isLive);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [agentPresence, setAgentPresence] = useState<string | null>(null);
  const [startingShift, setStartingShift] = useState(false);
  const [dueCallbacks, setDueCallbacks] = useState<number | null>(null);

  useEffect(() => {
    if (!isLive) return;
    const to = new Date().toISOString().slice(0, 10);
    const from = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    void (async () => {
      setLoading(true);
      const res = await proxyJson<ReportsSummary>(`reports/summary?from=${from}&to=${to}`);
      if (res.ok && res.data) {
        setSummary(res.data);
        setSummaryError(null);
      } else {
        setSummary(null);
        setSummaryError(res.error ?? "Live summary is unavailable.");
      }
      setLoading(false);
    })();
  }, [isLive]);

  useEffect(() => {
    if (!isLive || role !== "AGENT") return;
    void (async () => {
      const [presRes, cbRes] = await Promise.all([
        fetch("/api/proxy/dialer/presence", { cache: "no-store" }),
        fetch("/api/proxy/callbacks?status=due", { cache: "no-store" }),
      ]);
      if (presRes.ok) {
        const pj = await presRes.json().catch(() => null);
        setAgentPresence(String(pj?.data?.status ?? "offline"));
      }
      if (cbRes.ok) {
        const cj = await cbRes.json().catch(() => null);
        const list = Array.isArray(cj?.data) ? cj.data : Array.isArray(cj?.data?.callbacks) ? cj.data.callbacks : [];
        setDueCallbacks(list.length);
      }
    })();
  }, [isLive, role]);

  const href = (path: string) => appHref(basePath, path);

  async function startShift() {
    setStartingShift(true);
    try {
      const res = await fetch("/api/proxy/dialer/presence", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "ready" }),
      });
      if (res.ok) {
        setAgentPresence("ready");
        window.location.href = href("/agent");
      }
    } finally {
      setStartingShift(false);
    }
  }

  const quickLinksByRole: Record<RoleCode, { href: string; label: string; desc: string }[]> = {
    PLATFORM_SUPER_ADMIN: [
      { href: "/platform", label: nav.platform, desc: "Tenant health, provisioning, and platform operations" },
    ],
    TENANT_ADMIN: [
      { href: href("/users"), label: "Agents", desc: "Manage agents and account access" },
      { href: href("/calls"), label: nav.calls, desc: "Review live call records" },
      { href: href("/campaigns"), label: nav.campaigns, desc: d.moduleDescCampaigns },
      { href: href("/teams"), label: nav.teams, desc: "Organize agents and supervisors" },
      { href: href("/integrations/telephony"), label: nav.integrations, desc: "Configure telephony providers" },
    ],
    SUPERVISOR: [
      { href: href("/live"), label: nav.live, desc: d.moduleDescLive },
      { href: href("/teams"), label: nav.teams, desc: "Monitor team assignments" },
      { href: href("/calls"), label: nav.calls, desc: "Review team call activity" },
      { href: href("/campaigns"), label: nav.campaigns, desc: d.moduleDescCampaigns },
    ],
    AGENT: [
      { href: href("/agent"), label: nav.agentDesktop, desc: d.moduleDescAgent },
      { href: href("/leads"), label: nav.leads, desc: d.moduleDescLeads },
      { href: href("/calls"), label: nav.calls, desc: "Review your call activity" },
      { href: href("/autodialer"), label: nav.autodialer, desc: d.moduleDescAutodialer },
    ],
    VIEWER: [
      { href: href("/reports"), label: nav.reports, desc: "Read-only reports and usage" },
      { href: href("/live"), label: nav.live, desc: d.moduleDescLive },
      { href: href("/calls"), label: nav.calls, desc: "Review call records" },
      { href: href("/recordings"), label: nav.recordings, desc: "Review recordings" },
      { href: href("/billing"), label: nav.billing, desc: "View wallet and invoices" },
    ],
  };
  const quickLinks = quickLinksByRole[role];
  const welcomeCopy: Record<RoleCode, { title: string; subtitle: string }> = {
    PLATFORM_SUPER_ADMIN: {
      title: "Platform operations",
      subtitle: "Monitor tenant health and manage platform-wide operations.",
    },
    TENANT_ADMIN: {
      title: "Tenant operations",
      subtitle: "Manage agents, campaigns, teams, calls, and integrations.",
    },
    SUPERVISOR: {
      title: "Team overview",
      subtitle: "Track team performance, live activity, calls, and campaigns.",
    },
    AGENT: {
      title: "Your calling workspace",
      subtitle: "Open your desktop, work assigned leads, and review your calls.",
    },
    VIEWER: {
      title: "Read-only overview",
      subtitle: "View reports, live activity, calls, and billing — no dial or mutate rights.",
    },
  };
  const welcome = welcomeCopy[role];

  const hasSummary = Boolean(isLive && summary);
  const showDemoCharts = !isLive;

  const stats = hasSummary
    ? [
        { label: d.statCallsToday, value: String(summary!.overview.totalCalls), sub: d.statCallsSub },
        { label: d.statConnected, value: String(summary!.overview.answered), sub: d.statConnectedSub },
        { label: d.statMinutes, value: String(summary!.overview.totalTalkMinutes), sub: d.statMinutesSub },
        { label: d.statDids, value: String(summary!.overview.activeCampaigns), sub: d.statDidsSub },
        { label: d.statAgentsOnline, value: String(summary!.agentPerformance.length), sub: d.statAgentsSub },
        { label: d.statRevenue, value: `${summary!.overview.connectRate}%`, sub: d.statRevenueSub },
      ]
    : isLive
      ? [
          { label: d.statCallsToday, value: "—", sub: "No summary yet" },
          { label: d.statConnected, value: "—", sub: "No summary yet" },
          { label: d.statMinutes, value: "—", sub: "No summary yet" },
          { label: d.statDids, value: "—", sub: "No summary yet" },
          { label: d.statAgentsOnline, value: "—", sub: "No summary yet" },
          { label: d.statRevenue, value: "—", sub: "No summary yet" },
        ]
      : [
          { label: d.statAgentsOnline, value: "3 / 10", sub: d.statAgentsSub },
          { label: d.statDids, value: "1 / 5", sub: d.statDidsSub },
          { label: d.statMinutes, value: "2,847", sub: d.statMinutesSub },
          { label: d.statCallsToday, value: "248", sub: d.statCallsSub },
          { label: d.statConnected, value: "61", sub: d.statConnectedSub },
          { label: d.statRevenue, value: "1,240 €", sub: d.statRevenueSub },
        ];

  const agentRows = hasSummary && summary!.agentPerformance.length
    ? summary!.agentPerformance.slice(0, 5).map((a) => ({
        name: a.agentName,
        calls: a.calls,
        rate: a.connectRate,
      }))
    : isLive
      ? []
      : [
          { name: "Marie Agent", calls: 47, rate: 30 },
          { name: "Luc Agent", calls: 38, rate: 24 },
          { name: "Sofia Agent", calls: 29, rate: 28 },
        ];

  const campaignRows = hasSummary && summary!.campaignPerformance.length
    ? summary!.campaignPerformance.filter((c) => c.state === "running" || c.state === "paused").slice(0, 4)
    : isLive
      ? []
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
          <h1 className={shared.heroTitle}>{welcome.title}</h1>
          <p className={shared.heroLead}>{welcome.subtitle}</p>
        </div>
        <div className={shared.heroActions}>
          {quickLinks.slice(0, 3).map((link, index) => (
            <Link
              key={link.href}
              href={link.href}
              className={index === 0 ? shared.btnPrimary : index === 1 ? shared.btnSecondary : shared.btnGhost}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </header>

      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}
      {!isLive ? <p className={shared.bannerDemo}>{dict.common.demoBanner}</p> : null}

      {role === "AGENT" ? (
        <section className={shared.panel} data-testid="agent-shift-card">
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>Start your shift</span>
          </div>
          <div className={shared.panelBody}>
            <p className={shared.heroLead}>
              Presence:{" "}
              <strong>
                {!isLive
                  ? "demo ready"
                  : agentPresence ?? "checking…"}
              </strong>
              {dueCallbacks != null ? ` · ${dueCallbacks} callback(s) due` : ""}
            </p>
            <div className={shared.heroActions}>
              {isLive && agentPresence !== "ready" ? (
                <button
                  type="button"
                  className={shared.btnPrimary}
                  disabled={startingShift}
                  onClick={() => void startShift()}
                >
                  {startingShift ? "Starting…" : "Start shift → Agent desk"}
                </button>
              ) : (
                <Link href={href("/agent")} className={shared.btnPrimary}>
                  Open agent desk
                </Link>
              )}
              <Link href={href("/callbacks")} className={shared.btnSecondary}>
                Callbacks
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {isLive && summaryError && !loading ? (
        <p className={shared.bannerDemo}>
          Could not load live summary: {summaryError}
        </p>
      ) : null}
      {isLive && !loading && !summaryError && !summary ? (
        <p className={shared.bannerLive}>No live summary is available for this period.</p>
      ) : null}

      <div className={local.liveStrip}>
        <span className={local.liveDot} aria-hidden="true" />
        <span>
          {isLive
            ? loading
              ? "Loading live summary…"
              : hasSummary
                ? `${summary!.agentPerformance.length} agents in this summary`
                : "No live agent summary"
            : `${DEMO_AGENTS.filter((a) => a.status !== "break").length} ${d.agentsActive}`}
        </span>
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

      {showDemoCharts ? (
        <div className={local.chartsRow}>
          <div className={local.chartCard}>
            <div className={local.chartHeader}>
              <h3>{d.callsPerHour}</h3>
              <span className={local.chartSubtitle}>{`${d.today} · ${dict.common.modeDemo}`}</span>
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
      ) : null}

      <div className={local.bottomRow}>
        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>{d.agentPerformance}</span>
          </div>
          <div className={shared.panelBody}>
            {agentRows.length === 0 ? (
              <p className={shared.heroLead}>
                {isLive ? "No agent performance data for your role or period." : "—"}
              </p>
            ) : (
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
            )}
          </div>
        </div>

        <div className={shared.panel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>{d.activeCampaigns}</span>
            <Link href={href("/campaigns")} className={local.panelLink}>{d.manage}</Link>
          </div>
          <div className={shared.panelBody}>
            {campaignRows.length === 0 ? (
              <p className={shared.heroLead}>
                {isLive ? "No active campaigns in this summary." : "—"}
              </p>
            ) : (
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
            )}
          </div>
        </div>
      </div>

      <section className={local.section}>
        <div className={local.sectionHeader}>
          <h2>{d.recentActivity}</h2>
        </div>
        <div className={styles.activityList}>
          {(isLive
            ? hasSummary
              ? [
                  { text: <><strong>{summary!.overview.totalCalls}</strong> calls in selected period</>, time: d.today },
                  { text: <><strong>{summary!.overview.activeCampaigns}</strong> active campaigns</>, time: d.today },
                ]
              : [{ text: <>No recent activity summary available.</>, time: d.today }]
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
