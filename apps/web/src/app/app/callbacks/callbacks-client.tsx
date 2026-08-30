"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { useToast } from "@/components/app-toast";
import { ModuleInfo } from "@/components/module-info";
import styles from "./callbacks.module.css";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";

type CallbackStatus = "scheduled" | "due" | "in_progress" | "completed" | "missed" | "cancelled";

type Callback = {
  id: string;
  leadId?: string;
  leadName: string;
  leadCompany: string;
  phone: string;
  agentName: string;
  scheduledAt: string;
  reason: string;
  notes: string;
  status: CallbackStatus;
  campaignName: string;
};

const DEMO_CALLBACKS: Callback[] = [
  { id: "cb_1", leadName: "Jonas Berg", leadCompany: "Alpine Retail", phone: "+33611000002", agentName: "Marie Agent", scheduledAt: "2026-08-28T10:00:00", reason: "Follow-up on proposal", notes: "Interested in Scale plan.", status: "due", campaignName: "FR B2B Sales — Paris" },
  { id: "cb_2", leadName: "Camille Dupont", leadCompany: "Nord Soft", phone: "+33611000001", agentName: "Marie Agent", scheduledAt: "2026-08-29T14:00:00", reason: "Demo follow-up", notes: "Very interested.", status: "scheduled", campaignName: "FR B2B Sales — Paris" },
  { id: "cb_3", leadName: "Elena Krasniqi", leadCompany: "Balkan Trade", phone: "+33611000003", agentName: "Luc Agent", scheduledAt: "2026-08-27T09:00:00", reason: "Second follow-up", notes: "Left voicemail.", status: "missed", campaignName: "FR SMB Outreach" },
];

type Tab = "all" | "due" | "scheduled" | "completed" | "missed";

type Props = { locale: string; mode?: AuthMode };

function isDue(scheduledAt: string): boolean {
  return new Date(scheduledAt) <= new Date();
}

function normalizeStatus(status: CallbackStatus, scheduledAt: string): CallbackStatus {
  if (status === "scheduled" && isDue(scheduledAt)) return "due";
  return status;
}

export function CallbacksClient({ locale, mode = "demo" }: Props) {
  const dict = useDictionary();
  const cp = dict.callbacksPage;
  const demo = dict.demo;
  const mi = dict.moduleInfo;
  const { notify } = useToast();
  const isLive = mode === "real";
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [callbacks, setCallbacks] = useState<Callback[]>(isLive ? [] : DEMO_CALLBACKS);
  const [loading, setLoading] = useState(isLive);

  useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/proxy/callbacks?limit=100", { cache: "no-store" });
        if (!res.ok) throw new Error("fetch failed");
        const json = await res.json();
        if (!cancelled && json.success) {
          setCallbacks(
            (json.data.callbacks ?? []).map((cb: Callback & { campaignId?: string }) => ({
              ...cb,
              campaignName: cb.campaignName ?? cb.campaignId ?? "—",
              status: normalizeStatus(cb.status, cb.scheduledAt),
            })),
          );
        }
      } catch {
        if (!cancelled) notify(cp.loadError, "error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isLive, notify, cp.loadError]);

  const formatDateTime = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));

  const tabLabels: Record<Tab, string> = {
    all: cp.tabAll,
    due: cp.dueNow,
    scheduled: cp.upcoming,
    completed: cp.completed,
    missed: cp.missed,
  };

  const counts = useMemo(() => ({
    all: callbacks.length,
    due: callbacks.filter((c) => normalizeStatus(c.status, c.scheduledAt) === "due").length,
    scheduled: callbacks.filter((c) => c.status === "scheduled" && !isDue(c.scheduledAt)).length,
    completed: callbacks.filter((c) => c.status === "completed").length,
    missed: callbacks.filter((c) => c.status === "missed").length,
  }), [callbacks]);

  const filtered = callbacks.filter((cb) => {
    const status = normalizeStatus(cb.status, cb.scheduledAt);
    if (activeTab === "due") return status === "due";
    if (activeTab === "scheduled") return cb.status === "scheduled" && !isDue(cb.scheduledAt);
    if (activeTab !== "all") return cb.status === activeTab;
    return true;
  });

  function statusLabel(status: CallbackStatus, overdue: boolean) {
    if (status === "due" || overdue) return cp.statusDueNow;
    if (status === "scheduled") return cp.statusScheduled;
    if (status === "completed") return cp.statusCompleted;
    if (status === "cancelled") return cp.cancel;
    return cp.statusMissed;
  }

  function handleCallNow(cb: Callback) {
    notify(cp.calling.replace("{name}", cb.leadName), "info");
    window.location.href = `/app/agent?phone=${encodeURIComponent(cb.phone)}&lead=${encodeURIComponent(cb.leadName)}${cb.leadId ? `&leadId=${cb.leadId}` : ""}`;
  }

  async function handleReschedule(cb: Callback) {
    const next = new Date();
    next.setDate(next.getDate() + 1);
    next.setHours(10, 0, 0, 0);
    const scheduledAt = next.toISOString();

    if (isLive) {
      const res = await fetch(`/api/proxy/callbacks/${cb.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduledAt, status: "scheduled" }),
      });
      if (!res.ok) {
        notify(cp.loadError, "error");
        return;
      }
    }

    setCallbacks((prev) =>
      prev.map((item) =>
        item.id === cb.id ? { ...item, status: "scheduled", scheduledAt } : item,
      ),
    );
    notify(cp.rescheduled.replace("{name}", cb.leadName), "success");
  }

  async function handleComplete(cb: Callback) {
    if (isLive) {
      await fetch(`/api/proxy/callbacks/${cb.id}/complete`, { method: "PATCH" });
    }
    setCallbacks((prev) => prev.map((item) => (item.id === cb.id ? { ...item, status: "completed" } : item)));
    notify(`${cb.leadName}: ${cp.statusCompleted}`, "success");
  }

  async function handleCancel(cb: Callback) {
    if (isLive) {
      await fetch(`/api/proxy/callbacks/${cb.id}/cancel`, { method: "PATCH" });
    }
    setCallbacks((prev) => prev.filter((item) => item.id !== cb.id));
    notify(`${cb.leadName}: ${cp.cancel}`, "info");
  }

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow={dict.nav.callbacks}
        title={demo.pageCallbacks}
        lead={demo.pageCallbacksLead}
        actions={
          <>
            <Link href="/app/agent" className={shared.btnPrimary}>
              📞 {cp.startCalling}
            </Link>
            <ModuleInfo
              buttonLabel={mi.button}
              closeLabel={mi.close}
              whoLabel={mi.whoUses}
              workflowLabel={mi.workflow}
              rulesLabel={mi.rules}
              content={mi.callbacks}
            />
          </>
        }
      />

      {isLive ? <p className={shared.bannerLive}>{cp.liveBanner}</p> : null}
      {loading ? <p className={shared.heroLead}>…</p> : null}

      <div className={shared.statsRow}>
        {[
          { key: "due" as const, label: cp.dueNow, color: "#ef4444" },
          { key: "scheduled" as const, label: cp.upcoming, color: "#3b82f6" },
          { key: "completed" as const, label: cp.completed, color: "#22c55e" },
          { key: "missed" as const, label: cp.missed, color: "#f59e0b" },
        ].map(({ key, label, color }) => (
          <button
            key={key}
            type="button"
            className={shared.statCard}
            style={{ cursor: "pointer", textAlign: "center" }}
            onClick={() => setActiveTab(key === "scheduled" ? "scheduled" : key)}
          >
            <span className={shared.statValue} style={{ color }}>
              {counts[key]}
            </span>
            <span className={shared.statLabel}>{label}</span>
          </button>
        ))}
      </div>

      <div className={shared.toolbar}>
        <div className={shared.toolbarLeft}>
          {(["all", "due", "scheduled", "completed", "missed"] as Tab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              className={activeTab === tab ? shared.chipActive : shared.chip}
              onClick={() => setActiveTab(tab)}
            >
              {tabLabels[tab]}
              {counts[tab] > 0 ? ` (${counts[tab]})` : ""}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 && !loading ? (
        <div className={shared.emptyState}>
          <div className={styles.emptyIcon}>📅</div>
          <p>{cp.emptyTitle}</p>
          <p className={shared.heroLead}>{cp.emptyText}</p>
        </div>
      ) : (
        filtered.map((cb) => {
          const status = normalizeStatus(cb.status, cb.scheduledAt);
          const overdue = cb.status === "scheduled" && isDue(cb.scheduledAt);
          const canAct = status === "scheduled" || status === "due" || status === "missed";

          return (
            <article key={cb.id} className={`${styles.callbackCard} ${styles[status === "cancelled" ? "missed" : status]}`}>
              <div className={styles.callbackInfo}>
                <div className={styles.callbackName}>
                  {cb.leadName}
                  {status === "due" && (
                    <span className={styles.overdueBadge}>{cp.statusOverdue}</span>
                  )}
                </div>
                <div className={styles.callbackCompany}>{cb.leadCompany}</div>
                <div className={styles.callbackMeta}>
                  <span>{cb.phone}</span>
                  <span>·</span>
                  <span>{formatDateTime(cb.scheduledAt)}</span>
                  <span>·</span>
                  <span>{cb.agentName}</span>
                  {cb.campaignName ? (
                    <>
                      <span>·</span>
                      <span>{cb.campaignName}</span>
                    </>
                  ) : null}
                </div>
                <p className={styles.reasonLine}>
                  <strong>{cp.reasonLabel}:</strong> {cb.reason}
                </p>
                {cb.notes ? <div className={styles.callbackNotes}>&ldquo;{cb.notes}&rdquo;</div> : null}
              </div>
              <div className={styles.callbackActions}>
                <span className={`${styles.callbackStatusBadge} ${styles[status === "cancelled" ? "missed" : status]}`}>
                  {statusLabel(status, overdue)}
                </span>
                {canAct ? (
                  <>
                    <button
                      type="button"
                      className={`${styles.callbackBtn} ${styles.callbackBtnPrimary}`}
                      onClick={() => handleCallNow(cb)}
                    >
                      📞 {cp.callNow}
                    </button>
                    <button
                      type="button"
                      className={`${styles.callbackBtn} ${styles.callbackBtnSecondary}`}
                      onClick={() => handleReschedule(cb)}
                    >
                      ✏️ {cp.reschedule}
                    </button>
                    <button
                      type="button"
                      className={`${styles.callbackBtn} ${styles.callbackBtnSecondary}`}
                      onClick={() => handleComplete(cb)}
                    >
                      ✓ {cp.complete}
                    </button>
                    <button
                      type="button"
                      className={`${styles.callbackBtn} ${styles.callbackBtnSecondary}`}
                      onClick={() => handleCancel(cb)}
                    >
                      ✕ {cp.cancel}
                    </button>
                  </>
                ) : (
                  <span className={styles.completedHint}>✓ {cp.statusCompleted}</span>
                )}
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
