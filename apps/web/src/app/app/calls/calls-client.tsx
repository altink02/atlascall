"use client";

import { Fragment, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import type { AuthMode } from "@/auth/session-config";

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
  durationSec: number;
  requestId: string | null;
  diagnosticJson?: unknown;
  events?: CallEvent[];
  startedAt: string;
};

type Props = { authMode: AuthMode };

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function CallsClient({ authMode }: Props) {
  const isLive = authMode === "real";
  const [calls, setCalls] = useState<CallRow[]>([]);
  const [loading, setLoading] = useState(isLive);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [detail, setDetail] = useState<CallRow | null>(null);

  async function load() {
    if (!isLive) {
      setCalls([
        {
          id: "c_demo1",
          status: "completed",
          toNumber: "+33123456789",
          provider: "mock",
          durationSec: 142,
          requestId: "req_demo",
          startedAt: new Date().toISOString(),
          diagnosticJson: { code: "OK", message: "Demo call" },
          events: [
            {
              id: "e1",
              phase: "answered",
              detail: "Demo",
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
      const res = await fetch("/api/proxy/calls?limit=50", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load calls");
      const json = await res.json();
      setCalls(json.data?.calls ?? []);
    } catch {
      setError("Could not load calls.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLive]);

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

      <section className={shared.panel}>
        <div className={shared.panelBody}>
          {loading ? <p className={shared.heroLead}>Loading…</p> : null}
          {!loading && calls.length === 0 ? (
            <p className={shared.heroLead}>No calls yet.</p>
          ) : null}
          {!loading && calls.length > 0 ? (
            <div className={shared.tableScroll}>
              <table>
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Destination</th>
                    <th>Provider</th>
                    <th>Duration</th>
                    <th>Request ID</th>
                  </tr>
                </thead>
                <tbody>
                  {calls.map((c) => (
                    <Fragment key={c.id}>
                      <tr onClick={() => void toggleExpand(c.id)} style={{ cursor: "pointer" }}>
                        <td>{c.status}</td>
                        <td>{c.destination ?? c.toNumber ?? "—"}</td>
                        <td>{c.provider ?? "—"}</td>
                        <td>{formatDuration(c.durationSec ?? 0)}</td>
                        <td style={{ fontFamily: "ui-monospace, monospace", fontSize: "0.8rem" }}>
                          {c.requestId ?? "—"}
                        </td>
                      </tr>
                      {expanded === c.id ? (
                        <tr>
                          <td colSpan={5}>
                            <pre
                              style={{
                                margin: 0,
                                padding: "0.75rem",
                                overflow: "auto",
                                maxHeight: "16rem",
                                fontSize: "0.78rem",
                                background: "color-mix(in srgb, var(--panel) 70%, transparent)",
                                borderRadius: "0.5rem",
                              }}
                            >
                              {JSON.stringify(
                                {
                                  diagnosticJson: detail?.diagnosticJson ?? c.diagnosticJson ?? null,
                                  events: detail?.events ?? c.events ?? [],
                                },
                                null,
                                2,
                              )}
                            </pre>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
