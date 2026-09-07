"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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

type LeadOption = {
  id: string;
  name: string;
  company: string;
  phone: string;
};

const DEMO_CALLBACKS: Callback[] = [
  { id: "cb_1", leadId: "demo-lead-1", leadName: "Jonas Berg", leadCompany: "Alpine Retail", phone: "+33611000002", agentName: "Marie Agent", scheduledAt: "2026-08-28T10:00:00", reason: "Follow-up on proposal", notes: "Interested in Scale plan.", status: "due", campaignName: "FR B2B Sales — Paris" },
  { id: "cb_2", leadId: "demo-lead-2", leadName: "Camille Dupont", leadCompany: "Nord Soft", phone: "+33611000001", agentName: "Marie Agent", scheduledAt: "2026-08-29T14:00:00", reason: "Demo follow-up", notes: "Very interested.", status: "scheduled", campaignName: "FR B2B Sales — Paris" },
  { id: "cb_3", leadId: "demo-lead-3", leadName: "Elena Krasniqi", leadCompany: "Balkan Trade", phone: "+33611000003", agentName: "Luc Agent", scheduledAt: "2026-08-27T09:00:00", reason: "Second follow-up", notes: "Left voicemail.", status: "missed", campaignName: "FR SMB Outreach" },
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

function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToIso(local: string): string {
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) throw new Error("Invalid datetime");
  return d.toISOString();
}

function defaultTomorrowLocal(): string {
  const next = new Date();
  next.setDate(next.getDate() + 1);
  next.setHours(10, 0, 0, 0);
  return toLocalInputValue(next.toISOString());
}

function mapApiCallback(cb: Callback & { campaignId?: string }): Callback {
  return {
    ...cb,
    campaignName: cb.campaignName ?? cb.campaignId ?? "—",
    status: normalizeStatus(cb.status, cb.scheduledAt),
  };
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

  const [showCreate, setShowCreate] = useState(false);
  const [leadQuery, setLeadQuery] = useState("");
  const [leadOptions, setLeadOptions] = useState<LeadOption[]>([]);
  const [selectedLead, setSelectedLead] = useState<LeadOption | null>(null);
  const [createWhen, setCreateWhen] = useState(defaultTomorrowLocal());
  const [createReason, setCreateReason] = useState("");
  const [createNotes, setCreateNotes] = useState("");
  const [creating, setCreating] = useState(false);

  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleWhen, setRescheduleWhen] = useState("");
  const [rescheduling, setRescheduling] = useState(false);

  const reload = useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    try {
      const res = await fetch("/api/proxy/callbacks?limit=100", { cache: "no-store" });
      if (!res.ok) throw new Error("fetch failed");
      const json = await res.json();
      if (json.success) {
        setCallbacks((json.data.callbacks ?? []).map(mapApiCallback));
      }
    } catch {
      notify(cp.loadError, "error");
    } finally {
      setLoading(false);
    }
  }, [isLive, notify, cp.loadError]);

  useEffect(() => {
    if (!isLive) return;
    void reload();
  }, [isLive, reload]);

  useEffect(() => {
    if (!showCreate || !isLive) return;
    const q = leadQuery.trim();
    if (q.length < 2) {
      setLeadOptions([]);
      return;
    }
    const t = window.setTimeout(() => {
      void (async () => {
        const res = await fetch(`/api/proxy/leads?search=${encodeURIComponent(q)}&limit=8`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const rows = (json?.data?.leads ?? json?.data ?? []) as Array<Record<string, unknown>>;
        setLeadOptions(
          rows.map((r) => ({
            id: String(r.id),
            name:
              `${String(r.firstName ?? "")} ${String(r.lastName ?? "")}`.trim() ||
              String(r.name ?? "Lead"),
            company: String(r.company ?? ""),
            phone: String(r.phone ?? ""),
          })),
        );
      })();
    }, 250);
    return () => window.clearTimeout(t);
  }, [leadQuery, showCreate, isLive]);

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

  const counts = useMemo(
    () => ({
      all: callbacks.length,
      due: callbacks.filter((c) => normalizeStatus(c.status, c.scheduledAt) === "due").length,
      scheduled: callbacks.filter((c) => c.status === "scheduled" && !isDue(c.scheduledAt)).length,
      completed: callbacks.filter((c) => c.status === "completed").length,
      missed: callbacks.filter((c) => c.status === "missed").length,
    }),
    [callbacks],
  );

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

  function openReschedule(cb: Callback) {
    setRescheduleId(cb.id);
    setRescheduleWhen(toLocalInputValue(cb.scheduledAt) || defaultTomorrowLocal());
  }

  async function submitReschedule() {
    if (!rescheduleId) return;
    setRescheduling(true);
    try {
      const scheduledAt = localInputToIso(rescheduleWhen);
      const cb = callbacks.find((c) => c.id === rescheduleId);
      if (isLive) {
        const res = await fetch(`/api/proxy/callbacks/${rescheduleId}`, {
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
          item.id === rescheduleId ? { ...item, status: "scheduled", scheduledAt } : item,
        ),
      );
      notify(cp.rescheduled.replace("{name}", cb?.leadName ?? "callback"), "success");
      setRescheduleId(null);
    } catch {
      notify(cp.loadError, "error");
    } finally {
      setRescheduling(false);
    }
  }

  async function submitCreate() {
    if (!selectedLead) {
      notify("Select a lead first", "error");
      return;
    }
    setCreating(true);
    try {
      const scheduledAt = localInputToIso(createWhen);
      if (!isLive) {
        const demoCb: Callback = {
          id: `cb_demo_${Date.now()}`,
          leadId: selectedLead.id,
          leadName: selectedLead.name,
          leadCompany: selectedLead.company,
          phone: selectedLead.phone,
          agentName: "You",
          scheduledAt,
          reason: createReason || "Follow-up",
          notes: createNotes,
          status: normalizeStatus("scheduled", scheduledAt),
          campaignName: "—",
        };
        setCallbacks((prev) => [demoCb, ...prev]);
        notify(`Callback scheduled for ${selectedLead.name}`, "success");
        setShowCreate(false);
        return;
      }
      const res = await fetch("/api/proxy/callbacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: selectedLead.id,
          scheduledAt,
          reason: createReason || undefined,
          notes: createNotes || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        notify(err?.error?.message ?? cp.loadError, "error");
        return;
      }
      notify(`Callback scheduled for ${selectedLead.name}`, "success");
      setShowCreate(false);
      setSelectedLead(null);
      setLeadQuery("");
      setCreateReason("");
      setCreateNotes("");
      setCreateWhen(defaultTomorrowLocal());
      await reload();
    } catch {
      notify(cp.loadError, "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleComplete(cb: Callback) {
    if (isLive) {
      const res = await fetch(`/api/proxy/callbacks/${cb.id}/complete`, { method: "PATCH" });
      if (!res.ok) {
        notify(cp.loadError, "error");
        return;
      }
    }
    setCallbacks((prev) => prev.map((item) => (item.id === cb.id ? { ...item, status: "completed" } : item)));
    notify(`${cb.leadName}: ${cp.statusCompleted}`, "success");
  }

  async function handleCancel(cb: Callback) {
    if (isLive) {
      const res = await fetch(`/api/proxy/callbacks/${cb.id}/cancel`, { method: "PATCH" });
      if (!res.ok) {
        notify(cp.loadError, "error");
        return;
      }
    }
    setCallbacks((prev) => prev.filter((item) => item.id !== cb.id));
    notify(`${cb.leadName}: ${cp.cancel}`, "info");
  }

  const rescheduleTarget = callbacks.find((c) => c.id === rescheduleId) ?? null;

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow={dict.nav.callbacks}
        title={demo.pageCallbacks}
        lead={demo.pageCallbacksLead}
        actions={
          <>
            <button
              type="button"
              className={shared.btnSecondary}
              onClick={() => {
                setShowCreate(true);
                setCreateWhen(defaultTomorrowLocal());
              }}
            >
              Schedule callback
            </button>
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
                      onClick={() => openReschedule(cb)}
                    >
                      ✏️ {cp.reschedule}
                    </button>
                    <button
                      type="button"
                      className={`${styles.callbackBtn} ${styles.callbackBtnSecondary}`}
                      onClick={() => void handleComplete(cb)}
                    >
                      ✓ {cp.complete}
                    </button>
                    <button
                      type="button"
                      className={`${styles.callbackBtn} ${styles.callbackBtnSecondary}`}
                      onClick={() => void handleCancel(cb)}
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

      {showCreate ? (
        <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && setShowCreate(false)}>
          <div className={styles.modal} role="dialog" aria-label="Schedule callback">
            <div className={styles.modalHead}>
              <h2>Schedule callback</h2>
              <button type="button" className={styles.modalClose} onClick={() => setShowCreate(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <div className={styles.modalBody}>
              <label className={styles.formField}>
                <span>Lead</span>
                {selectedLead ? (
                  <div className={styles.selectedLead}>
                    <strong>{selectedLead.name}</strong>
                    <span>
                      {selectedLead.phone}
                      {selectedLead.company ? ` · ${selectedLead.company}` : ""}
                    </span>
                    <button type="button" className={shared.btnGhost} onClick={() => setSelectedLead(null)}>
                      Change
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      type="search"
                      value={leadQuery}
                      onChange={(e) => setLeadQuery(e.target.value)}
                      placeholder={isLive ? "Search lead name or phone…" : "Type to pick demo lead"}
                    />
                    {!isLive && leadQuery.length >= 2 ? (
                      <ul className={styles.leadResults}>
                        {DEMO_CALLBACKS.filter((d) =>
                          d.leadName.toLowerCase().includes(leadQuery.toLowerCase()),
                        ).map((d) => (
                          <li key={d.id}>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedLead({
                                  id: d.leadId ?? d.id,
                                  name: d.leadName,
                                  company: d.leadCompany,
                                  phone: d.phone,
                                })
                              }
                            >
                              {d.leadName} · {d.phone}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {isLive && leadOptions.length > 0 ? (
                      <ul className={styles.leadResults}>
                        {leadOptions.map((opt) => (
                          <li key={opt.id}>
                            <button type="button" onClick={() => setSelectedLead(opt)}>
                              {opt.name} · {opt.phone}
                              {opt.company ? ` · ${opt.company}` : ""}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                )}
              </label>
              <label className={styles.formField}>
                <span>When</span>
                <input type="datetime-local" value={createWhen} onChange={(e) => setCreateWhen(e.target.value)} />
              </label>
              <label className={styles.formField}>
                <span>Reason</span>
                <input type="text" value={createReason} onChange={(e) => setCreateReason(e.target.value)} placeholder="Follow-up" />
              </label>
              <label className={styles.formField}>
                <span>Notes</span>
                <textarea value={createNotes} onChange={(e) => setCreateNotes(e.target.value)} rows={3} />
              </label>
            </div>
            <div className={styles.modalFooter}>
              <button type="button" className={shared.btnSecondary} onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button type="button" className={shared.btnPrimary} disabled={creating || !selectedLead} onClick={() => void submitCreate()}>
                {creating ? "Saving…" : "Schedule"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {rescheduleTarget ? (
        <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && setRescheduleId(null)}>
          <div className={styles.modal} role="dialog" aria-label="Reschedule callback">
            <div className={styles.modalHead}>
              <h2>Reschedule · {rescheduleTarget.leadName}</h2>
              <button type="button" className={styles.modalClose} onClick={() => setRescheduleId(null)} aria-label="Close">
                ✕
              </button>
            </div>
            <div className={styles.modalBody}>
              <label className={styles.formField}>
                <span>New time</span>
                <input
                  type="datetime-local"
                  value={rescheduleWhen}
                  onChange={(e) => setRescheduleWhen(e.target.value)}
                />
              </label>
            </div>
            <div className={styles.modalFooter}>
              <button type="button" className={shared.btnSecondary} onClick={() => setRescheduleId(null)}>
                Cancel
              </button>
              <button type="button" className={shared.btnPrimary} disabled={rescheduling} onClick={() => void submitReschedule()}>
                {rescheduling ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
