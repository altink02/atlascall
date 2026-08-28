"use client";

import { useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import styles from "./callbacks.module.css";

type CallbackStatus = "scheduled" | "due" | "completed" | "missed" | "cancelled";

type Callback = {
  id: string;
  leadName: string;
  leadCompany: string;
  phone: string;
  agentName: string;
  scheduledAt: string;
  timezone: string;
  reason: string;
  notes: string;
  status: CallbackStatus;
  campaignName: string;
};

const DEMO_CALLBACKS: Callback[] = [
  {
    id: "cb_1",
    leadName: "Jonas Berg",
    leadCompany: "Alpine Retail",
    phone: "+33611000002",
    agentName: "Marie Agent",
    scheduledAt: "2026-08-28T10:00:00",
    timezone: "Europe/Paris",
    reason: "Follow-up on proposal",
    notes: "Interested in Scale plan. Wants to discuss pricing.",
    status: "due",
    campaignName: "FR B2B Sales — Paris",
  },
  {
    id: "cb_2",
    leadName: "Camille Dupont",
    leadCompany: "Nord Soft",
    phone: "+33611000001",
    agentName: "Marie Agent",
    scheduledAt: "2026-08-29T14:00:00",
    timezone: "Europe/Paris",
    reason: "Demo follow-up",
    notes: "Very interested. Demo went well. Send proposal.",
    status: "scheduled",
    campaignName: "FR B2B Sales — Paris",
  },
  {
    id: "cb_3",
    leadName: "Elena Krasniqi",
    leadCompany: "Balkan Trade",
    phone: "+33611000003",
    agentName: "Luc Agent",
    scheduledAt: "2026-08-27T09:00:00",
    timezone: "Europe/Paris",
    reason: "Second follow-up",
    notes: "Left voicemail.",
    status: "missed",
    campaignName: "FR SMB Outreach",
  },
  {
    id: "cb_4",
    leadName: "Marc Petit",
    leadCompany: "Seine Logistics",
    phone: "+33611000004",
    agentName: "Marie Agent",
    scheduledAt: "2026-08-26T11:00:00",
    timezone: "Europe/Paris",
    reason: "Initial contact",
    notes: "Connected. Wants more info.",
    status: "completed",
    campaignName: "FR B2B Sales — Paris",
  },
  {
    id: "cb_5",
    leadName: "Sara Hoxha",
    leadCompany: "Adriatic Foods",
    phone: "+33611000005",
    agentName: "Sofia Agent",
    scheduledAt: "2026-08-28T16:00:00",
    timezone: "Europe/Paris",
    reason: "Contract review",
    notes: "Legal needs to review contract.",
    status: "scheduled",
    campaignName: "FR B2B Sales — Paris",
  },
];

type Tab = "all" | "due" | "scheduled" | "completed" | "missed";

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function isDue(scheduledAt: string): boolean {
  return new Date(scheduledAt) <= new Date();
}

export default function CallbacksPage() {
  const { locale, dict, role } = getAppContext();
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [callbacks] = useState<Callback[]>(DEMO_CALLBACKS);

  const filtered = callbacks.filter((cb) => {
    if (activeTab === "due") return cb.status === "due" || (cb.status === "scheduled" && isDue(cb.scheduledAt));
    if (activeTab !== "all") return cb.status === activeTab;
    return true;
  });

  const counts: Record<string, number> = {
    all: callbacks.length,
    due: callbacks.filter((c) => c.status === "due" || (c.status === "scheduled" && isDue(c.scheduledAt))).length,
    scheduled: callbacks.filter((c) => c.status === "scheduled").length,
    completed: callbacks.filter((c) => c.status === "completed").length,
    missed: callbacks.filter((c) => c.status === "missed").length,
  };

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/callbacks">
      <div className={styles.callbacksContainer}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
          <div>
            <h1 style={{ margin: "0 0 0.25rem" }}>Callbacks</h1>
            <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>
              Scheduled follow-up calls for your leads
            </p>
          </div>
          <Link href="/app/agent" className={styles.callbackBtnPrimary} style={{ textDecoration: "none" }}>
            📞 Start Calling
          </Link>
        </div>

        {/* Summary */}
        <div className={styles.summaryRow}>
          {[
            { label: "Due Now", value: counts.due, color: "#ef4444" },
            { label: "Upcoming", value: counts.scheduled, color: "#3b82f6" },
            { label: "Completed", value: counts.completed, color: "#22c55e" },
            { label: "Missed", value: counts.missed, color: "#f59e0b" },
            { label: "Total", value: counts.all, color: "var(--fg)" },
          ].map(({ label, value, color }) => (
            <div key={label} className={styles.summaryCard}>
              <span className={styles.summaryValue} style={{ color }}>{value}</span>
              <span className={styles.summaryLabel}>{label}</span>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            {(["all", "due", "scheduled", "completed", "missed"] as Tab[]).map((tab) => (
              <button
                key={tab}
                className={`${styles.tab} ${activeTab === tab ? styles.active : ""}`}
                onClick={() => setActiveTab(tab)}
                type="button"
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {counts[tab] > 0 && (
                  <span className={styles.tabBadge}>{counts[tab]}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Callback Cards */}
        {filtered.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>📅</div>
            <p className={styles.emptyTitle}>No callbacks</p>
            <p className={styles.emptyText}>
              No callbacks in this category. Callbacks are created after a call when you select "Schedule Callback" as the disposition.
            </p>
          </div>
        ) : (
          filtered.map((cb) => {
            const overdue = cb.status === "scheduled" && isDue(cb.scheduledAt);
            const status = overdue ? "due" : cb.status;
            return (
              <div key={cb.id} className={`${styles.callbackCard} ${styles[status]}`}>
                <div className={styles.callbackInfo}>
                  <div className={styles.callbackName}>
                    {cb.leadName}
                    {status === "due" && (
                      <span style={{ fontSize: "0.72rem", background: "color-mix(in srgb, #ef4444 15%, transparent)", color: "#ef4444", padding: "0.1rem 0.4rem", borderRadius: 999, fontWeight: 600, border: "1px solid #ef4444" }}>
                        OVERDUE
                      </span>
                    )}
                  </div>
                  <div className={styles.callbackCompany}>{cb.leadCompany}</div>
                  <div className={styles.callbackMeta}>
                    <span>📞</span>
                    <span>{cb.phone}</span>
                    <span>·</span>
                    <span>📅</span>
                    <span>{formatDateTime(cb.scheduledAt)}</span>
                    <span>·</span>
                    <span>👤 {cb.agentName}</span>
                    <span>·</span>
                    <span>{cb.campaignName}</span>
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: "0.25rem" }}>
                    <strong>Reason:</strong> {cb.reason}
                  </div>
                  {cb.notes && (
                    <div className={styles.callbackNotes}>"{cb.notes}"</div>
                  )}
                </div>
                <div className={styles.callbackActions}>
                  <span className={`${styles.callbackStatusBadge} ${styles[status]}`}>
                    {status === "due" ? "DUE NOW" : status.toUpperCase()}
                  </span>
                  {(status === "scheduled" || status === "due") && (
                    <>
                      <button className={`${styles.callbackBtn} ${styles.callbackBtnPrimary}`} type="button">
                        📞 Call Now
                      </button>
                      <button className={`${styles.callbackBtn} ${styles.callbackBtnSecondary}`} type="button">
                        ✏️ Reschedule
                      </button>
                    </>
                  )}
                  {status === "completed" && (
                    <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>✓ Completed</span>
                  )}
                  {status === "missed" && (
                    <button className={`${styles.callbackBtn} ${styles.callbackBtnSecondary}`} type="button">
                      🔄 Reschedule
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </AppShell>
  );
}
