"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthMode } from "@/auth/session-config";
import { pollTestCallStatus, TEST_CALL_SETUP_PHASES } from "@/lib/telephony/poll-test-call";
import { formatDialError } from "@/lib/telephony/format-dial-error";
import styles from "./dialer.module.css";

type CallerIdItem = {
  id: string;
  e164: string;
  label: string | null;
  enabled: boolean;
  isDefault: boolean;
};

export type DialerResult = {
  callId: string | null;
  status: string;
  durationSec: number;
  disposition: string;
};

type Props = {
  authMode: AuthMode;
  destination?: string;
  integrationId?: string;
  onComplete?: (result: DialerResult) => void;
};

const ACTIVE_STATES = new Set(["initiating", "connecting", "ringing", "answered", "connected"]);

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

async function readJson(response: Response): Promise<{
  data?: {
    callId?: string;
    providerCallId?: string;
    status?: string;
    detail?: string | null;
    diagnostic?: { message?: string; code?: string; operatorAction?: string } | null;
  };
  error?: { message?: string; code?: string } | string;
  success?: boolean;
}> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error(
      response.status >= 500
        ? `Telephony API error (HTTP ${response.status}) — empty response. The API may be waking up or the SIP INVITE timed out. Wait 30s and retry.`
        : `Empty response from telephony API (HTTP ${response.status}).`,
    );
  }
  try {
    return JSON.parse(text) as {
      data?: {
        callId?: string;
        providerCallId?: string;
        status?: string;
        detail?: string | null;
        diagnostic?: { message?: string; code?: string; operatorAction?: string } | null;
      };
      error?: { message?: string; code?: string } | string;
      success?: boolean;
    };
  } catch {
    throw new Error(
      `Telephony API returned non-JSON (HTTP ${response.status}): ${text.slice(0, 120)}`,
    );
  }
}

export function Dialer({
  authMode,
  destination: initialDestination = "+",
  integrationId,
  onComplete,
}: Props) {
  const [destination, setDestination] = useState(initialDestination);
  const [callerIds, setCallerIds] = useState<CallerIdItem[]>([]);
  const [callerId, setCallerId] = useState("");
  const [callId, setCallId] = useState<string | null>(null);
  const [providerCallId, setProviderCallId] = useState<string | null>(null);
  const [status, setStatus] = useState("idle");
  const [duration, setDuration] = useState(0);
  const [disposition, setDisposition] = useState("");
  const [detail, setDetail] = useState("");
  const demoTimers = useRef<number[]>([]);

  const clearDemoTimers = useCallback(() => {
    demoTimers.current.forEach((timer) => window.clearTimeout(timer));
    demoTimers.current = [];
  }, []);

  useEffect(() => {
    if (authMode !== "real") return;
    let cancelled = false;
    void fetch("/api/proxy/caller-ids", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        const text = await response.text();
        if (!text.trim()) return null;
        try {
          return JSON.parse(text) as { data?: { items?: CallerIdItem[] } };
        } catch {
          return null;
        }
      })
      .then((payload) => {
        if (cancelled || !payload) return;
        const enabled = (payload.data?.items ?? []).filter((item) => item.enabled);
        setCallerIds(enabled);
        setCallerId(enabled.find((item) => item.isDefault)?.e164 ?? enabled[0]?.e164 ?? "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [authMode]);

  useEffect(() => {
    if (!ACTIVE_STATES.has(status)) return;
    const timer = window.setInterval(() => setDuration((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const needsStatusPoll =
    authMode === "real" &&
    Boolean(providerCallId) &&
    TEST_CALL_SETUP_PHASES.has(status);

  useEffect(() => {
    if (!needsStatusPoll || !providerCallId) return;
    const ac = new AbortController();
    void pollTestCallStatus({
      callId: providerCallId,
      signal: ac.signal,
      intervalMs: 2500,
      onStatus: (next, payload) => {
        setStatus(next);
        if (next === "failed") {
          setDetail(
            formatDialError(
              { data: { detail: payload.detail, diagnostic: payload.diagnostic } },
              payload.detail ?? "Call failed",
            ),
          );
        }
        return TEST_CALL_SETUP_PHASES.has(next);
      },
    });
    return () => ac.abort();
  }, [needsStatusPoll, providerCallId]);

  useEffect(() => () => clearDemoTimers(), [clearDemoTimers]);

  async function dial() {
    setDetail("");
    setDuration(0);
    setCallId(null);
    setProviderCallId(null);
    setStatus("connecting");

    if (authMode !== "real") {
      clearDemoTimers();
      demoTimers.current = [
        window.setTimeout(() => setStatus("ringing"), 600),
        window.setTimeout(() => setStatus("connected"), 1800),
      ];
      return;
    }

    try {
      // Dedicated telephony route (longer maxDuration) — not the generic proxy.
      const response = await fetch("/api/telephony/test-call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          destination: destination.trim(),
          ...(integrationId ? { integrationId } : {}),
          ...(callerId ? { callerId } : {}),
        }),
      });
      const payload = await readJson(response);
      if (!response.ok || !payload.data) {
        setStatus("failed");
        setDetail(formatDialError(payload, `Call failed (HTTP ${response.status})`));
        return;
      }
      setCallId(payload.data.callId ?? null);
      setProviderCallId(payload.data.providerCallId ?? payload.data.callId ?? null);
      setStatus(payload.data.status ?? "ringing");
      setDetail(
        formatDialError(
          { data: payload.data },
          payload.data.detail ?? "",
        ),
      );
      if (payload.data.status === "failed") {
        /* already shown via detail */
      }
    } catch (error) {
      setStatus("failed");
      setDetail(error instanceof Error ? error.message : "Call request failed");
    }
  }

  async function hangup() {
    clearDemoTimers();
    if (authMode === "real" && (providerCallId || callId)) {
      const id = providerCallId ?? callId!;
      try {
        await fetch(`/api/telephony/test-call/${encodeURIComponent(id)}/hangup`, {
          method: "POST",
        });
      } catch {
        setDetail("Hangup confirmation could not be retrieved.");
      }
    }
    setStatus("ended");
    onComplete?.({ callId, status: "ended", durationSec: duration, disposition });
  }

  const active = ACTIVE_STATES.has(status);

  return (
    <section className={styles.dialer} aria-label="Outbound dialer">
      <div className={styles.fields}>
        <label>
          <span>Destination</span>
          <input
            type="tel"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            disabled={active}
            placeholder="+33123456789"
            autoComplete="tel"
          />
        </label>
        <label>
          <span>Caller ID</span>
          <select
            value={callerId}
            onChange={(event) => setCallerId(event.target.value)}
            disabled={active || authMode !== "real"}
          >
            <option value="">Provider default</option>
            {callerIds.map((item) => (
              <option key={item.id} value={item.e164}>
                {item.label ? `${item.label} — ` : ""}
                {item.e164}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Disposition</span>
          <input
            type="text"
            value={disposition}
            onChange={(event) => setDisposition(event.target.value)}
            placeholder="Optional call outcome"
          />
        </label>
      </div>

      <div className={styles.status}>
        <span>{status}</span>
        <strong>{formatDuration(duration)}</strong>
        {authMode !== "real" ? <small>Demo simulation — no SIP call is placed.</small> : null}
      </div>
      {authMode === "real" ? (
        <p className={styles.mediaBanner}>
          Signaling-only: this dialer places a server SIP INVITE. Agent mic/RTP is MEDIA_UNAVAILABLE until the media bridge ships.
        </p>
      ) : null}
      {detail ? <p className={styles.detail}>{detail}</p> : null}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.dial}
          disabled={active || destination.trim().length < 8}
          onClick={() => void dial()}
        >
          Dial
        </button>
        <button type="button" className={styles.hangup} disabled={!active} onClick={() => void hangup()}>
          Hang up
        </button>
      </div>
    </section>
  );
}
