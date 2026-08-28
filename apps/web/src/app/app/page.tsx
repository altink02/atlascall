"use client";

import { useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import styles from "./app.module.css";

const HOURS = ["08h", "09h", "10h", "11h", "12h", "13h", "14h", "15h", "16h", "17h", "18h"];
const CALLS_DATA = [3, 12, 24, 31, 18, 8, 28, 35, 22, 15, 6];
const TALK_DATA = [5, 18, 32, 45, 22, 10, 38, 48, 30, 20, 8];
const maxCalls = Math.max(...CALLS_DATA);
const maxTalk = Math.max(...TALK_DATA);

export default function AppHomePage() {
  const { locale, dict, role } = getAppContext();

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app">
      <h1>Dashboard</h1>
      <p className={styles.lead}>
        Real-time overview of your call center operations.
      </p>

      {/* Top-level metrics */}
      <div className={styles.metrics}>
        {[
          { label: "Agents Online", value: "3 / 10", sub: "2 available, 1 on call" },
          { label: "DIDs Active", value: "1 / 5", sub: "+33 1 84 99 00 42" },
          { label: "Minutes Used", value: "2 847 / 5 000", sub: "57% of monthly quota" },
          { label: "Calls Today", value: "248", sub: "↑ 12% vs yesterday" },
          { label: "Connected", value: "61", sub: "25% answer rate" },
          { label: "Revenue Today", value: "1 240 €", sub: "3 new sales" },
        ].map(({ label, value, sub }) => (
          <article key={label}>
            <h2>{label}</h2>
            <p className={styles.metricValue}>{value}</p>
            <p>{sub}</p>
          </article>
        ))}
      </div>

      {/* Live operations bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "1.5rem 0 1rem", flexWrap: "wrap", gap: "0.75rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.35rem 0.75rem", borderRadius: "999px", border: "1px solid #22c55e", color: "#22c55e", fontSize: "0.8rem", fontWeight: 600 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#22c55e", animation: "pulse 2s infinite" }} />
            LIVE
          </span>
          <span style={{ fontSize: "0.85rem", color: "var(--muted)" }}>3 agents active · 1 call in progress</span>
        </div>
        <Link href="/app/live" style={{ fontSize: "0.85rem", color: "var(--accent)", fontWeight: 600 }}>
          View Live Wallboard →
        </Link>
      </div>

      {/* Charts */}
      <div className={styles.dashboardGrid}>
        <div className={styles.panel}>
          <h3>Calls / Hour <span style={{ fontSize: "0.8rem", color: "var(--muted)", fontWeight: 400 }}>Today</span></h3>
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
        <div className={styles.panel}>
          <h3>Talk Time / Hour <span style={{ fontSize: "0.8rem", color: "var(--muted)", fontWeight: 400 }}>Minutes</span></h3>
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
        <div className={styles.panel}>
          <h3>Agent Performance</h3>
          {[
            { name: "Marie Agent", calls: 47, talkMin: 142, connected: 14, rate: 30 },
            { name: "Luc Agent", calls: 38, talkMin: 118, connected: 9, rate: 24 },
            { name: "Sofia Agent", calls: 29, talkMin: 95, connected: 8, rate: 28 },
          ].map(({ name, calls, talkMin, connected, rate }) => (
            <div key={name} style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
              <div style={{ minWidth: 90, fontSize: "0.85rem", fontWeight: 500 }}>{name}</div>
              <div style={{ flex: 1, display: "flex", gap: "0.3rem", alignItems: "center" }}>
                <div style={{ flex: 1, height: 6, borderRadius: 999, background: "var(--line)" }}>
                  <div style={{ height: "100%", borderRadius: 999, background: "var(--accent)", width: `${rate}%`, transition: "width 0.3s" }} />
                </div>
                <span style={{ fontSize: "0.75rem", color: "var(--muted)", minWidth: 40 }}>{rate}%</span>
              </div>
              <span style={{ fontSize: "0.78rem", color: "var(--muted)", minWidth: 60, textAlign: "right" }}>{calls} calls</span>
            </div>
          ))}
        </div>
        <div className={styles.panel}>
          <h3>Campaign Summary</h3>
          {[
            { name: "FR B2B Sales — Paris", state: "running", leads: 150, connected: 38, rate: 25 },
            { name: "FR SMB Outreach", state: "paused", leads: 89, connected: 21, rate: 24 },
          ].map(({ name, state, leads, connected, rate }) => (
            <div key={name} style={{ marginBottom: "0.75rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem" }}>
                <span style={{ fontSize: "0.88rem", fontWeight: 500 }}>{name}</span>
                <span style={{ fontSize: "0.75rem", padding: "0.15rem 0.5rem", borderRadius: 999, border: "1px solid", borderColor: state === "running" ? "#22c55e" : "#f59e0b", color: state === "running" ? "#22c55e" : "#f59e0b", textTransform: "capitalize" }}>
                  {state}
                </span>
              </div>
              <div style={{ display: "flex", gap: "1rem", fontSize: "0.78rem", color: "var(--muted)" }}>
                <span>{leads} leads</span>
                <span>{connected} connected</span>
                <span>{rate}% conv.</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Activity Feed */}
      <h2 className={styles.sectionTitle}>Recent Activity</h2>
      <div className={styles.activityList}>
        {[
          { icon: "📞", text: <><strong>Marie Agent</strong> connected with <strong>Camille Dupont</strong> · 2m 22s</>, time: "2 min ago" },
          { icon: "📋", text: <><strong>Callback</strong> scheduled: <strong>Jonas Berg</strong> for tomorrow 10:00</>, time: "8 min ago" },
          { icon: "✅", text: <><strong>Sale</strong> created: <strong>3 200 €</strong> — Camille Dupont</>, time: "12 min ago" },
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

      <div className={styles.actions}>
        <Link href="/app/autodialer" className={styles.primary}>
          Open Autodialer
        </Link>
        <Link href="/app/agent" className={styles.secondary}>
          Agent Desktop
        </Link>
        <Link href="/app/leads" className={styles.secondary}>
          Manage Leads
        </Link>
        <Link href="/app/reports" className={styles.secondary}>
          View Reports
        </Link>
      </div>
    </AppShell>
  );
}
