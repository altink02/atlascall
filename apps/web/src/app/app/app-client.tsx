"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./app.module.css";
import local from "./app-client.module.css";

const HOURS = ["08h", "09h", "10h", "11h", "12h", "13h", "14h", "15h", "16h", "17h", "18h"];
const CALLS_DATA = [3, 12, 24, 31, 18, 8, 28, 35, 22, 15, 6];
const TALK_DATA = [5, 18, 32, 45, 22, 10, 38, 48, 30, 20, 8];
const maxCalls = Math.max(...CALLS_DATA);
const maxTalk = Math.max(...TALK_DATA);

export function AppClient() {
  const [activeModule, setActiveModule] = useState<string | null>(null);

  const quickLinks = [
    { href: "/app/autodialer", icon: "📞", label: "Autodialer", desc: "Queue & progressive dial", color: "#22c55e" },
    { href: "/app/agent", icon: "🖥️", label: "Agent Desktop", desc: "Scripts & dispositions", color: "#2f6fed" },
    { href: "/app/leads", icon: "📋", label: "Leads", desc: "CSV import & management", color: "#8b5cf6" },
    { href: "/app/campaigns", icon: "🎯", label: "Campaigns", desc: "State machine & modes", color: "#f59e0b" },
    { href: "/app/sales", icon: "💰", label: "Sales", desc: "Kanban pipeline", color: "#06b6d4" },
    { href: "/app/compliance", icon: "🛡️", label: "Compliance", desc: "DNC & consent", color: "#ef4444" },
    { href: "/app/live", icon: "🔴", label: "Live Wallboard", desc: "Real-time monitoring", color: "#22c55e" },
    { href: "/app/reports", icon: "📈", label: "Reports", desc: "Analytics & stats", color: "#2f6fed" },
  ];

  return (
    <div className={local.dashboard}>
      {/* Header */}
      <div className={local.header}>
        <div className={local.headerTop}>
          <div className={local.greeting}>
            <h1>Welcome back</h1>
            <p>Real-time overview of your call center operations</p>
          </div>
          <div className={local.headerActions}>
            <div className={local.liveIndicator}>
              <span className={local.liveDot} />
              <span>3 agents active · 1 call in progress</span>
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className={local.statsGrid}>
          {[
            { label: "Agents Online", value: "3 / 10", sub: "2 available, 1 on call", icon: "👥" },
            { label: "DIDs Active", value: "1 / 5", sub: "+33 1 84 99 00 42", icon: "☎️" },
            { label: "Minutes Used", value: "2,847 / 5,000", sub: "57% of monthly quota", icon: "⏱️" },
            { label: "Calls Today", value: "248", sub: "↑ 12% vs yesterday", icon: "📞" },
            { label: "Connected", value: "61", sub: "25% answer rate", icon: "✅" },
            { label: "Revenue", value: "1,240 €", sub: "3 new sales", icon: "💰" },
          ].map(({ label, value, sub, icon }) => (
            <div key={label} className={local.statCard}>
              <div className={local.statIcon}>{icon}</div>
              <div className={local.statContent}>
                <div className={local.statValue}>{value}</div>
                <div className={local.statLabel}>{label}</div>
                <div className={local.statSub}>{sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Module Grid */}
      <div className={local.section}>
        <div className={local.sectionHeader}>
          <h2>Explore Modules</h2>
          <Link href="/app/live" className={local.viewAll}>
            View Live Wallboard →
          </Link>
        </div>
        <div className={local.moduleGrid}>
          {quickLinks.map(({ href, icon, label, desc, color }) => (
            <Link
              key={href}
              href={href}
              className={local.moduleCard}
              onMouseEnter={() => setActiveModule(label)}
              onMouseLeave={() => setActiveModule(null)}
            >
              <div className={local.moduleIconWrap} style={{ borderColor: `${color}40`, background: `${color}15` }}>
                <span className={local.moduleIcon}>{icon}</span>
              </div>
              <div className={local.moduleInfo}>
                <div className={local.moduleLabel}>{label}</div>
                <div className={local.moduleDesc}>{desc}</div>
              </div>
              <span className={local.moduleArrow}>→</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Charts Row */}
      <div className={local.chartsRow}>
        <div className={local.chartCard}>
          <div className={local.chartHeader}>
            <h3>Calls / Hour</h3>
            <span className={local.chartSubtitle}>Today</span>
          </div>
          <div className={styles.chartArea}>
            <div className={styles.chartBars}>
              {CALLS_DATA.map((v, i) => (
                <div
                  key={i}
                  className={styles.chartBar}
                  style={{ height: `${(v / maxCalls) * 100}%` }}
                  title={`${v} calls at ${HOURS[i]}`}
                />
              ))}
            </div>
            <div className={styles.chartLabels}>
              {HOURS.map((h) => <span key={h} className={styles.chartLabel}>{h}</span>)}
            </div>
          </div>
        </div>
        <div className={local.chartCard}>
          <div className={local.chartHeader}>
            <h3>Talk Time / Hour</h3>
            <span className={local.chartSubtitle}>Minutes</span>
          </div>
          <div className={styles.chartArea}>
            <div className={styles.chartBars}>
              {TALK_DATA.map((v, i) => (
                <div
                  key={i}
                  className={styles.chartBar}
                  style={{ height: `${(v / maxTalk) * 100}%` }}
                  title={`${v} min at ${HOURS[i]}`}
                />
              ))}
            </div>
            <div className={styles.chartLabels}>
              {HOURS.map((h) => <span key={h} className={styles.chartLabel}>{h}</span>)}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className={local.bottomRow}>
        {/* Agent Performance */}
        <div className={styles.panel}>
          <div className={local.panelHeader}>
            <h3>Agent Performance</h3>
          </div>
          <div className={local.agentList}>
            {[
              { name: "Marie Agent", calls: 47, rate: 30, color: "#2f6fed" },
              { name: "Luc Agent", calls: 38, rate: 24, color: "#22c55e" },
              { name: "Sofia Agent", calls: 29, rate: 28, color: "#8b5cf6" },
            ].map(({ name, calls, rate, color }) => (
              <div key={name} className={local.agentRow}>
                <div className={local.agentAvatar} style={{ background: `${color}30`, color }}>
                  {name.charAt(0)}
                </div>
                <div className={local.agentInfo}>
                  <div className={local.agentName}>{name}</div>
                  <div className={local.agentMeta}>{calls} calls today</div>
                </div>
                <div className={local.agentProgress}>
                  <div className={local.progressBar}>
                    <div className={local.progressFill} style={{ width: `${rate}%`, background: color }} />
                  </div>
                  <span className={local.progressLabel}>{rate}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Campaign Summary */}
        <div className={styles.panel}>
          <div className={local.panelHeader}>
            <h3>Campaign Summary</h3>
            <Link href="/app/campaigns" className={local.panelLink}>Manage →</Link>
          </div>
          <div className={local.campaignList}>
            {[
              { name: "FR B2B Sales — Paris", state: "running", leads: 150, rate: 25, color: "#22c55e" },
              { name: "FR SMB Outreach", state: "paused", leads: 89, rate: 24, color: "#f59e0b" },
            ].map(({ name, state, leads, rate, color }) => (
              <div key={name} className={local.campaignRow}>
                <div className={local.campaignInfo}>
                  <div className={local.campaignName}>{name}</div>
                  <div className={local.campaignMeta}>{leads} leads</div>
                </div>
                <div className={local.campaignStats}>
                  <span className={local.campaignRate}>{rate}%</span>
                  <span className={local.campaignState} style={{ color, borderColor: `${color}40`, background: `${color}15` }}>
                    {state}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Feed */}
      <div className={local.section}>
        <div className={local.sectionHeader}>
          <h2>Recent Activity</h2>
        </div>
        <div className={styles.activityList}>
          {[
            { icon: "📞", text: <><strong>Marie Agent</strong> connected with <strong>Camille Dupont</strong> · 2m 22s</>, time: "2 min ago" },
            { icon: "📋", text: <><strong>Callback</strong> scheduled: <strong>Jonas Berg</strong> for tomorrow 10:00</>, time: "8 min ago" },
            { icon: "✅", text: <><strong>Sale</strong> created: <strong>3,200 €</strong> — Camille Dupont</>, time: "12 min ago" },
            { icon: "🔔", text: <><strong>Campaign "FR B2B"</strong> exceeded 100 connected calls today</>, time: "34 min ago" },
            { icon: "🛑", text: <><strong>Compliance block:</strong> Lead +33611000009 suppressed (DNC)</>, time: "1h ago" },
            { icon: "📞", text: <><strong>Luc Agent</strong> ended call with <strong>Elena Krasniqi</strong> · 1m 47s · Voicemail</>, time: "2h ago" },
          ].map(({ icon, text, time }, i) => (
            <div key={i} className={styles.activityItem}>
              <div className={styles.activityIcon}>{icon}</div>
              <div className={styles.activityContent}>
                <p className={styles.activityText}>{text}</p>
                <span className={styles.activityTime}>{time}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className={local.quickActions}>
        <Link href="/app/autodialer" className={local.primaryAction}>
          <span>📞</span>
          Open Autodialer
        </Link>
        <Link href="/app/agent" className={local.secondaryAction}>
          <span>🖥️</span>
          Agent Desktop
        </Link>
        <Link href="/app/leads" className={local.secondaryAction}>
          <span>📋</span>
          Manage Leads
        </Link>
        <Link href="/app/reports" className={local.secondaryAction}>
          <span>📈</span>
          View Reports
        </Link>
      </div>
    </div>
  );
}
