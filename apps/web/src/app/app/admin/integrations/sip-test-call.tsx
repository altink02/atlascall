"use client";

import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "./sip-test-call.module.css";

type CallStatus = "idle" | "initiating" | "ringing" | "answered" | "ended" | "failed";

export function SipTestCallPanel() {
  const [destination, setDestination] = useState("+");
  const [busy, setBusy] = useState(false);
  const [callId, setCallId] = useState<string | null>(null);
  const [status, setStatus] = useState<CallStatus>("idle");
  const [detail, setDetail] = useState("");
  const [provider, setProvider] = useState("");

  const poll = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/telephony/test-call/${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: { status?: string } };
      const next = (json.data?.status ?? "initiating") as CallStatus;
      setStatus(next);
      if (next === "ended" || next === "failed") setCallId(null);
    } catch {
      /* ignore poll errors */
    }
  }, []);

  useEffect(() => {
    if (!callId) return;
    if (status === "ended" || status === "failed") return;
    const t = setInterval(() => void poll(callId), 2000);
    return () => clearInterval(t);
  }, [callId, status, poll]);

  async function startCall() {
    setBusy(true);
    setDetail("");
    setStatus("initiating");
    try {
      const res = await fetch("/api/telephony/test-call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ destination: destination.trim() }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        error?: string;
        data?: {
          initiated?: boolean;
          callId?: string;
          status?: CallStatus;
          detail?: string | null;
          provider?: string;
        };
      };
      if (!res.ok) {
        setStatus("failed");
        setDetail(json.error ?? `HTTP ${res.status}`);
        return;
      }
      setProvider(json.data?.provider ?? "");
      setCallId(json.data?.callId ?? null);
      setStatus((json.data?.status as CallStatus) ?? "initiating");
      setDetail(json.data?.detail ?? "");
    } catch (e) {
      setStatus("failed");
      setDetail(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function hangup() {
    if (!callId) return;
    setBusy(true);
    try {
      await fetch(`/api/telephony/test-call/${encodeURIComponent(callId)}/hangup`, {
        method: "POST",
      });
      setStatus("ended");
      setCallId(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.panel} aria-label="SIP test call">
      <header className={styles.head}>
        <h2 className={styles.title}>CommPeak SIP test call</h2>
        <p className={styles.lead}>
          Places one outbound INVITE through the server-side SIP trunk. Credentials stay on the
          API — never in the browser.
        </p>
      </header>
      <label className={styles.field}>
        <span>Destination number (E.164)</span>
        <input
          type="tel"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          placeholder="+33123456789"
          autoComplete="tel"
        />
      </label>
      <div className={styles.actions}>
        <button
          type="button"
          className={shared.btnPrimary}
          disabled={busy || !destination.trim()}
          onClick={() => void startCall()}
        >
          {busy && status === "initiating" ? "Calling…" : "Test Call"}
        </button>
        {callId && status !== "ended" && status !== "failed" ? (
          <button
            type="button"
            className={shared.btnSecondary}
            disabled={busy}
            onClick={() => void hangup()}
          >
            Hang up
          </button>
        ) : null}
      </div>
      <dl className={styles.statusGrid}>
        <div>
          <dt>Status</dt>
          <dd className={styles[`st_${status}`] ?? undefined}>{status}</dd>
        </div>
        <div>
          <dt>Call / session ID</dt>
          <dd className={styles.mono}>{callId ?? "—"}</dd>
        </div>
        <div>
          <dt>Provider</dt>
          <dd>{provider || "—"}</dd>
        </div>
      </dl>
      {detail ? <p className={styles.detail}>{detail}</p> : null}
    </section>
  );
}
