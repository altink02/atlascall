"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SipClientConfig } from "@/app/api/telephony/sip-config/route";
import type { AuthMode } from "@/auth/session-config";
import styles from "./softphone-panel.module.css";

export type SoftphoneCallState =
  | "idle"
  | "connecting"
  | "ringing"
  | "active"
  | "on_hold"
  | "muted"
  | "ended";

type Props = {
  phoneNumber: string;
  leadName?: string;
  disabled?: boolean;
  authMode?: AuthMode;
  onCallStart?: () => void;
  onCallEnd?: (durationSec: number) => void;
  labels: {
    ready: string;
    connecting: string;
    ringing: string;
    connected: string;
    onHold: string;
    muted: string;
    ended: string;
    dial: string;
    hangup: string;
    mute: string;
    hold: string;
    sipReady: string;
    sipSimulated: string;
    sipRequired?: string;
  };
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, "0");
  const s = (sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function SoftphonePanel({
  phoneNumber,
  leadName,
  disabled,
  authMode = "demo",
  onCallStart,
  onCallEnd,
  labels,
}: Props) {
  const [sipConfig, setSipConfig] = useState<SipClientConfig | null>(null);
  const [callState, setCallState] = useState<SoftphoneCallState>("idle");
  const [duration, setDuration] = useState(0);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const sessionRef = useRef<{ bye?: () => void; terminate?: () => void } | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const allowSimulation = authMode === "demo";
  const sipReady = Boolean(sipConfig?.configured);
  const realModeBlocked = authMode === "real" && !sipReady;

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/telephony/sip-config");
        if (!res.ok) return;
        const json = await res.json();
        setSipConfig(json.data as SipClientConfig);
      } catch {
        /* SIP config unavailable */
      }
    })();
  }, []);

  useEffect(() => {
    if (callState === "active" || callState === "ringing" || callState === "connecting") {
      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callState]);

  const simulateCall = useCallback(() => {
    if (!allowSimulation) return;
    setCallState("connecting");
    onCallStart?.();
    window.setTimeout(() => setCallState("ringing"), 800);
    window.setTimeout(() => setCallState("active"), 2500);
  }, [allowSimulation, onCallStart]);

  const startSipCall = useCallback(async () => {
    if (!sipConfig?.configured || !phoneNumber) return;
    setCallState("connecting");
    setDuration(0);
    onCallStart?.();

    try {
      const sip = await import("sip.js");
      const { UserAgent, Registerer, Inviter, SessionState } = sip;

      const domain = sipConfig.domain!;
      const target = UserAgent.makeURI(`sip:${phoneNumber}@${domain}`);
      if (!target) {
        if (allowSimulation) simulateCall();
        return;
      }

      const userAgent = new UserAgent({
        uri: UserAgent.makeURI(sipConfig.uri!)!,
        ...(sipConfig.callerId ? { displayName: sipConfig.callerId } : {}),
        transportOptions: { server: sipConfig.wsUrl! },
        authorizationUsername: sipConfig.username!,
        authorizationPassword: sipConfig.password!,
      });

      const registerer = new Registerer(userAgent);
      await userAgent.start();
      await registerer.register();

      const inviter = new Inviter(userAgent, target, {
        sessionDescriptionHandlerOptions: { constraints: { audio: true, video: false } },
      });
      sessionRef.current = inviter;

      inviter.stateChange.addListener((state: string) => {
        if (state === SessionState.Establishing) setCallState("ringing");
        if (state === SessionState.Established) setCallState("active");
        if (state === SessionState.Terminated) setCallState("ended");
      });

      await inviter.invite();
      setCallState("ringing");
    } catch {
      if (allowSimulation) simulateCall();
    }
  }, [sipConfig, phoneNumber, onCallStart, simulateCall, allowSimulation]);

  const startCall = useCallback(() => {
    if (disabled || !phoneNumber || realModeBlocked) return;
    if (sipConfig?.configured) void startSipCall();
    else if (allowSimulation) simulateCall();
  }, [disabled, phoneNumber, realModeBlocked, sipConfig, startSipCall, simulateCall, allowSimulation]);

  const endCall = useCallback(() => {
    if (sessionRef.current) {
      try {
        sessionRef.current.bye?.();
      } catch {
        try {
          sessionRef.current.terminate?.();
        } catch {
          /* ignore */
        }
      }
      sessionRef.current = null;
    }
    const endedDuration = duration;
    setCallState("ended");
    onCallEnd?.(endedDuration);
    window.setTimeout(() => {
      setCallState("idle");
      setDuration(0);
    }, 600);
  }, [duration, onCallEnd]);

  const stateLabel: Record<SoftphoneCallState, string> = {
    idle: labels.ready,
    connecting: labels.connecting,
    ringing: labels.ringing,
    active: labels.connected,
    on_hold: labels.onHold,
    muted: labels.muted,
    ended: labels.ended,
  };

  const onCall = callState !== "idle" && callState !== "ended";

  const badgeLabel = realModeBlocked
    ? (labels.sipRequired ?? "SIP not configured")
    : sipReady
      ? labels.sipReady
      : labels.sipSimulated;

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <div>
          <p className={styles.title}>{leadName ?? phoneNumber}</p>
          <p className={styles.sub}>{phoneNumber}</p>
        </div>
        <span className={`${styles.badge}${realModeBlocked ? ` ${styles.badgeWarn}` : ""}`}>
          {badgeLabel}
        </span>
      </div>

      {realModeBlocked ? (
        <p className={styles.blockedNote}>
          {labels.sipRequired ?? "Configure SIP_* environment variables to place live calls."}
        </p>
      ) : null}

      <div className={styles.statusRow}>
        <span className={styles.state}>{stateLabel[callState]}</span>
        {onCall ? <span className={styles.timer}>{formatDuration(duration)}</span> : null}
      </div>

      <div className={styles.actions}>
        {!onCall ? (
          <button
            type="button"
            className={styles.dialBtn}
            disabled={disabled || !phoneNumber || realModeBlocked}
            onClick={startCall}
          >
            📞 {labels.dial}
          </button>
        ) : (
          <>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setCallState((s) => (s === "muted" ? "active" : "muted"))}
            >
              {callState === "muted" ? "🔇" : "🎤"} {labels.mute}
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setCallState((s) => (s === "on_hold" ? "active" : "on_hold"))}
            >
              ⏸ {labels.hold}
            </button>
            <button type="button" className={styles.hangupBtn} onClick={endCall}>
              ✕ {labels.hangup}
            </button>
          </>
        )}
        <button type="button" className={styles.keypadBtn} onClick={() => setKeypadOpen((v) => !v)}>
          ⌨
        </button>
      </div>

      {keypadOpen ? (
        <div className={styles.keypad}>
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((k) => (
            <button key={k} type="button" className={styles.key}>
              {k}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
