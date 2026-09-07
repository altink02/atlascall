"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import type { RoleCode } from "@atlascall/rbac";
import type { AuthMode } from "@/auth/session-config";
import styles from "./calls.module.css";

type CallEvent = {
  id: string;
  phase: string;
  detail: string | null;
  sipStatus: number | null;
  createdAt: string;
};

type CallRow = {
  id: string;
  status: string;
  toNumber: string | null;
  destination?: string | null;
  provider: string | null;
  disposition?: string | null;
  agentId?: string | null;
  durationSec: number;
  requestId: string | null;
  diagnosticJson?: unknown;
  events?: CallEvent[];
  startedAt: string;
};

type Props = { authMode: AuthMode; role: RoleCode };

const DISPOSITION_OPTIONS = [
  "interested",
  "not_interested",
  "callback",
  "voicemail",
  "wrong_number",
  "no_answer",
  "busy",
  "do_not_call",
  "sale",
] as const;

const STATUS_OPTIONS = [
  "",
  "initiating",
  "ringing",
  "answered",
  "completed",
  "failed",
  "busy",
  "no_answer",
  "cancelled",
];

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function diagnosticSummary(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  const code = typeof d.code === "string" ? d.code : null;
  const message = typeof d.message === "string" ? d.message : null;
  const action =
    typeof d.operatorAction === "string"
      ? d.operatorAction
      : typeof (d.diagnostic as { operatorAction?: string } | undefined)?.operatorAction === "string"
        ? (d.diagnostic as { operatorAction: string }).operatorAction
        : null;
  const parts = [code, message, action].filter(Boolean);
  return parts.length ? parts.join(" — ") : null;
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoIsoDate(days: number) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

export function CallsClient({ authMode, role }: Props) {
  const isLive = authMode === "real";
  const canQa =
    role === "SUPERVISOR" || role === "TENANT_ADMIN" || role === "PLATFORM_SUPER_ADMIN";
  const [calls, setCalls] = useState<CallRow[]>([]);
  const [loading, setLoading] = useState(isLive);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [detail, setDetail] = useState<CallRow | null>(null);
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState(daysAgoIsoDate(7));
  const [to, setTo] = useState(todayIsoDate());
  const [q, setQ] = useState("");
  const [provider, setProvider] = useState("");
  const [qaCallId, setQaCallId] = useState<string | null>(null);
  const [qaDisposition, setQaDisposition] = useState<string>("interested");
  const [qaNotes, setQaNotes] = useState("");
  const [qaSaving, setQaSaving] = useState(false);
  const [qaMessage, setQaMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isLive) {
      setCalls([
        {
          id: "c_demo1",
          status: "completed",
          toNumber: "+33123456789",
          provider: "mock",
          disposition: "interested",
          durationSec: 142,
          requestId: "req_demo",
          startedAt: new Date().toISOString(),
          diagnosticJson: { code: "OK", message: "Demo call" },
          events: [
            {
              id: "e1",
              phase: "invite",
              detail: "Outbound INVITE",
              sipStatus: null,
              createdAt: new Date(Date.now() - 5000).toISOString(),
            },
            {
              id: "e2",
              phase: "answered",
              detail: "Demo answer",
              sipStatus: 200,
              createdAt: new Date().toISOString(),
            },
          ],
        },
      ]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (status) params.set("status", status);
      if (from) params.set("from", from);
      if (to) params.set("to", to.includes("T") ? to : `${to}T23:59:59.999Z`);
      if (q.trim()) params.set("q", q.trim());
      if (provider.trim()) params.set("provider", provider.trim());
      const res = await fetch(`/api/proxy/calls?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load calls");
      const json = await res.json();
      setCalls(json.data?.calls ?? []);
    } catch {
      setError("Could not load calls.");
    } finally {
      setLoading(false);
    }
  }, [isLive, status, from, to, q, provider]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleExpand(id: string) {
    if (expanded === id) {
      setExpanded(null);
      setDetail(null);
      return;
    }
    setExpanded(id);
    const existing = calls.find((c) => c.id === id);
    if (!isLive) {
      setDetail(existing ?? null);
      return;
    }
    try {
      const res = await fetch(`/api/proxy/calls/${encodeURIComponent(id)}`, { cache: "no-store" });
      if (!res.ok) {
        setDetail(existing ?? null);
        return;
      }
      const json = await res.json();
      setDetail(json.data ?? existing ?? null);
    } catch {
      setDetail(existing ?? null);
    }
  }

  async function submitQaCorrection() {
    if (!qaCallId || !qaDisposition) return;
    setQaSaving(true);
    setQaMessage(null);
    try {
      if (!isLive) {
        setCalls((prev) =>
          prev.map((c) => (c.id === qaCallId ? { ...c, disposition: qaDisposition } : c)),
        );
        setDetail((d) => (d?.id === qaCallId ? { ...d, disposition: qaDisposition } : d));
        setQaMessage("Demo disposition updated.");
        setQaCallId(null);
        return;
      }
      const notes = qaNotes.trim()
        ? `[QA correction] ${qaNotes.trim()}`
        : `[QA correction] disposition set to ${qaDisposition}`;
      const res = await fetch("/api/proxy/dialer/wrap-up", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          callId: qaCallId,
          disposition: qaDisposition,
          notes,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setQaMessage(json?.error?.message ?? `QA update failed (HTTP ${res.status})`);
        return;
      }
      setCalls((prev) =>
        prev.map((c) => (c.id === qaCallId ? { ...c, disposition: qaDisposition } : c)),
      );
      setDetail((d) => (d?.id === qaCallId ? { ...d, disposition: qaDisposition } : d));
      setQaMessage("Disposition updated.");
      setQaCallId(null);
      setQaNotes("");
    } catch {
      setQaMessage("QA update failed.");
    } finally {
      setQaSaving(false);
    }
  }

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow="Operations"
        title="Calls"
        lead="Recent outbound and inbound call records with diagnostics."
        actions={
          <button type="button" className={shared.btnSecondary} onClick={() => void load()}>
            Refresh
          </button>
        }
      />

      {!isLive ? <p className={shared.bannerDemo}>Demo data — sign in for live call history.</p> : null}
      {error ? <p className={shared.bannerLive}>{error}</p> : null}
      {qaMessage ? <p className={shared.bannerLive}>{qaMessage}</p> : null}

      {isLive ? (
        <form
          className={styles.filters}
          onSubmit={(e) => {
            e.preventDefault();
            void load();
          }}
        >
          <label className={styles.filterField}>
            <span>Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s || "all"} value={s}>
                  {s || "All"}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.filterField}>
            <span>From</span>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className={styles.filterField}>
            <span>To</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label className={styles.filterField}>
            <span>Provider</span>
            <input
              type="text"
              value={provider}
              placeholder="commpeak"
              onChange={(e) => setProvider(e.target.value)}
            />
          </label>
          <label className={styles.filterFieldWide}>
            <span>Search</span>
            <input
              type="search"
              value={q}
              placeholder="Number, request id…"
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <button type="submit" className={shared.btnSecondary}>
            Apply
          </button>
        </form>
      ) : null}

      <section className={shared.panel}>
        <div className={shared.panelBody}>
          {loading ? <p className={shared.heroLead}>Loading…</p> : null}
          {!loading && calls.length === 0 ? (
            <p className={shared.heroLead}>No calls match these filters.</p>
          ) : null}
          {!loading && calls.length > 0 ? (
            <div className={shared.tableScroll}>
              <table>
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Destination</th>
                    <th>Disposition</th>
                    <th>Provider</th>
                    <th>Duration</th>
                    <th>Request ID</th>
                  </tr>
                </thead>
                <tbody>
                  {calls.map((c) => {
                    const row = expanded === c.id ? (detail ?? c) : c;
                    const events = [...(row.events ?? [])].sort(
                      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
                    );
                    const diagText = diagnosticSummary(row.diagnosticJson);
                    return (
                      <Fragment key={c.id}>
                        <tr onClick={() => void toggleExpand(c.id)} style={{ cursor: "pointer" }}>
                          <td>{c.status}</td>
                          <td>{c.destination ?? c.toNumber ?? "—"}</td>
                          <td>{c.disposition ?? "—"}</td>
                          <td>{c.provider ?? "—"}</td>
                          <td>{formatDuration(c.durationSec ?? 0)}</td>
                          <td style={{ fontFamily: "ui-monospace, monospace", fontSize: "0.8rem" }}>
                            {c.requestId ?? "—"}
                          </td>
                        </tr>
                        {expanded === c.id ? (
                          <tr>
                            <td colSpan={6}>
                              <div className={styles.detail}>
                                {diagText ? (
                                  <p className={styles.diagSummary}>
                                    <strong>Diagnostic</strong> {diagText}
                                  </p>
                                ) : (
                                  <p className={styles.diagSummary}>
                                    <strong>Diagnostic</strong> No structured diagnostic on this row.
                                  </p>
                                )}

                                <h3 className={styles.timelineTitle}>Event timeline</h3>
                                {events.length === 0 ? (
                                  <p className={styles.emptyEvents}>No CallEvents recorded.</p>
                                ) : (
                                  <ol className={styles.timeline}>
                                    {events.map((ev) => (
                                      <li key={ev.id} className={styles.timelineItem}>
                                        <span className={styles.time}>{formatTime(ev.createdAt)}</span>
                                        <span className={styles.phase}>{ev.phase}</span>
                                        {ev.sipStatus != null ? (
                                          <span className={styles.sip}>SIP {ev.sipStatus}</span>
                                        ) : null}
                                        {ev.detail ? (
                                          <span className={styles.evDetail}>{ev.detail}</span>
                                        ) : null}
                                      </li>
                                    ))}
                                  </ol>
                                )}

                                {canQa ? (
                                  <div className={styles.qaBox}>
                                    <h3 className={styles.timelineTitle}>QA disposition</h3>
                                    {qaCallId === c.id ? (
                                      <div className={styles.qaForm}>
                                        <label>
                                          <span>Disposition</span>
                                          <select
                                            value={qaDisposition}
                                            onChange={(e) => setQaDisposition(e.target.value)}
                                          >
                                            {DISPOSITION_OPTIONS.map((d) => (
                                              <option key={d} value={d}>
                                                {d}
                                              </option>
                                            ))}
                                          </select>
                                        </label>
                                        <label>
                                          <span>QA note</span>
                                          <input
                                            type="text"
                                            value={qaNotes}
                                            onChange={(e) => setQaNotes(e.target.value)}
                                            placeholder="Optional correction note"
                                          />
                                        </label>
                                        <div className={styles.qaActions}>
                                          <button
                                            type="button"
                                            className={shared.btnSecondary}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setQaCallId(null);
                                            }}
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            className={shared.btnPrimary}
                                            disabled={qaSaving}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              void submitQaCorrection();
                                            }}
                                          >
                                            {qaSaving ? "Saving…" : "Save disposition"}
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        className={shared.btnSecondary}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setQaCallId(c.id);
                                          setQaDisposition(row.disposition || "interested");
                                          setQaNotes("");
                                        }}
                                      >
                                        Correct disposition
                                      </button>
                                    )}
                                  </div>
                                ) : null}

                                {row.diagnosticJson != null ? (
                                  <details className={styles.raw}>
                                    <summary>Raw diagnostic JSON</summary>
                                    <pre>{JSON.stringify(row.diagnosticJson, null, 2)}</pre>
                                  </details>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
