"use client";

import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "./sip-test-call.module.css";

type CallStatus = "idle" | "initiating" | "ringing" | "answered" | "ended" | "failed" | "completed";

type IntegrationOption = {
  definitionId: string;
  name: string;
  enabled: boolean;
  status: string;
};

type Diagnostic = {
  code?: string;
  message?: string;
  sipStatus?: number;
  requestId?: string;
};

type Props = {
  integrations?: IntegrationOption[];
};

export function SipTestCallPanel({ integrations = [] }: Props) {
  const enabled = integrations.filter((i) => i.enabled && i.definitionId.startsWith("sip."));
  const [integrationId, setIntegrationId] = useState(enabled[0]?.definitionId ?? "");
  const [destination, setDestination] = useState("+");
  const [callerId, setCallerId] = useState("");
  const [busy, setBusy] = useState(false);
  const [callId, setCallId] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [status, setStatus] = useState<CallStatus>("idle");
  const [detail, setDetail] = useState("");
  const [provider, setProvider] = useState("");
  const [diagnostic, setDiagnostic] = useState<Diagnostic | null>(null);

  useEffect(() => {
    if (!integrationId && enabled[0]) setIntegrationId(enabled[0].definitionId);
  }, [enabled, integrationId]);

  const poll = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/telephony/test-call/${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: { status?: string } };
      const next = (json.data?.status ?? "initiating") as CallStatus;
      setStatus(next);
      if (next === "ended" || next === "failed" || next === "completed") setCallId(null);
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
    setDiagnostic(null);
    setStatus("initiating");
    try {
      const res = await fetch("/api/telephony/test-call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          destination: destination.trim(),
          ...(integrationId ? { integrationId } : {}),
          ...(callerId.trim() ? { callerId: callerId.trim() } : {}),
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        error?: string | { message?: string };
        data?: {
          initiated?: boolean;
          callId?: string;
          providerCallId?: string;
          status?: CallStatus;
          detail?: string | null;
          provider?: string;
          integrationId?: string | null;
          requestId?: string;
          diagnostic?: Diagnostic | null;
        };
      };
      if (!res.ok) {
        setStatus("failed");
        const err =
          typeof json.error === "string"
            ? json.error
            : json.error?.message ?? `HTTP ${res.status}`;
        setDetail(err);
        return;
      }
      setProvider(json.data?.provider ?? "");
      setCallId(json.data?.providerCallId ?? json.data?.callId ?? null);
      setRequestId(json.data?.requestId ?? null);
      setStatus((json.data?.status as CallStatus) ?? "initiating");
      setDetail(json.data?.detail ?? "");
      setDiagnostic(json.data?.diagnostic ?? null);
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

  const inCall = Boolean(callId) && status !== "ended" && status !== "failed" && status !== "completed";

  return (
    <section className={styles.panel} aria-label="Test outbound call">
      <header className={styles.head}>
        <h2 className={styles.title}>Test Outbound Call</h2>
        <p className={styles.lead}>
          Places one outbound call through the selected telephony integration. Credentials stay on
          the API — never in the browser. Success is only reported when the provider answers.
        </p>
      </header>

      {enabled.length === 0 ? (
        <p className={styles.detail}>
          No enabled SIP integrations. Enable a provider in Integrations, then retry.
        </p>
      ) : (
        <label className={styles.field}>
          <span>Provider</span>
          <select
            value={integrationId}
            onChange={(e) => setIntegrationId(e.target.value)}
          >
            {enabled.map((i) => (
              <option key={i.definitionId} value={i.definitionId}>
                {i.name} ({i.definitionId})
              </option>
            ))}
          </select>
        </label>
      )}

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

      <label className={styles.field}>
        <span>Caller ID (optional — authorized CID only)</span>
        <input
          type="tel"
          value={callerId}
          onChange={(e) => setCallerId(e.target.value)}
          placeholder="Leave blank for integration default"
        />
      </label>

      <div className={styles.actions}>
        <button
          type="button"
          className={shared.btnPrimary}
          disabled={busy || inCall || !destination.trim() || enabled.length === 0}
          onClick={() => void startCall()}
        >
          {busy && status === "initiating" ? "Calling…" : "Start Test Call"}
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
          <dt>Call ID</dt>
          <dd className={styles.mono}>{callId ?? "—"}</dd>
        </div>
        <div>
          <dt>Request ID</dt>
          <dd className={styles.mono}>{requestId ?? "—"}</dd>
        </div>
        <div>
          <dt>Provider</dt>
          <dd>{provider || "—"}</dd>
        </div>
        <div>
          <dt>Integration</dt>
          <dd className={styles.mono}>{integrationId || "—"}</dd>
        </div>
      </dl>
      {diagnostic ? (
        <p className={styles.detail}>
          <strong>{diagnostic.code ?? "error"}</strong>: {diagnostic.message}
          {diagnostic.sipStatus ? ` (SIP ${diagnostic.sipStatus})` : ""}
        </p>
      ) : null}
      {detail && !diagnostic ? <p className={styles.detail}>{detail}</p> : null}
    </section>
  );
}
