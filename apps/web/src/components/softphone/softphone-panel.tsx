"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SipClientConfig } from "@/lib/telephony/sip-config";
import {
  allowSoftphoneSimulation,
  fetchSipConfig,
  isRealModeBlocked,
  type SipLoadResult,
} from "@/lib/telephony/sip-client";
import type { AuthMode } from "@/auth/session-config";
import {
  IconHold,
  IconKeypad,
  IconMic,
  IconMicOff,
  IconPhone,
  IconPhoneOff,
  IconPlay,
} from "@/components/softphone/call-control-icons";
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
  authMode: AuthMode;
  /** When true and idle, show an editable number field (manual dial). */
  numberEditable?: boolean;
  /** When false, hide the idle Dial button (parent owns Manual Dialer). */
  showIdleDial?: boolean;
  onPhoneChange?: (value: string) => void;
  /** Fired before media dial — parent can POST /dialer/manual-dial. */
  onDialIntent?: () => void | Promise<void>;
  onCallStart?: () => void;
  onCallEnd?: (durationSec: number) => void;
  sipResult?: SipLoadResult;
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
    sipRequired: string;
    sipConfigError?: string;
    sipUnauthorized?: string;
    sipTimeout?: string;
    keypad?: string;
    numberLabel?: string;
  };
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, "0");
  const s = (sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function blockedCopy(labels: Props["labels"], result: SipLoadResult): string {
  if (result.status === "unauthorized") return labels.sipUnauthorized ?? labels.sipRequired;
  if (result.status === "timeout") return labels.sipTimeout ?? labels.sipRequired;
  if (result.status === "network" || result.status === "malformed" || result.status === "http") {
    return labels.sipConfigError ?? labels.sipRequired;
  }
  return labels.sipRequired;
}

export function SoftphonePanel({
  phoneNumber,
  leadName,
  disabled,
  authMode,
  numberEditable = false,
  showIdleDial = true,
  onPhoneChange,
  onDialIntent,
  onCallStart,
  onCallEnd,
  sipResult,
  labels,
}: Props) {
  const [internalResult, setInternalResult] = useState<SipLoadResult>({
    status: "loading",
    config: null,
  });
  const [callState, setCallState] = useState<SoftphoneCallState>("idle");
  const [duration, setDuration] = useState(0);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [lineError, setLineError] = useState<string | null>(null);
  const sessionRef = useRef<{ bye?: () => void; terminate?: () => void } | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const durationRef = useRef(0);

  const result = sipResult ?? internalResult;
  const sipConfig: SipClientConfig | null = result.config;
  const allowSimulation = allowSoftphoneSimulation(authMode);
  const sipReady = Boolean(sipConfig?.configured);
  const realModeBlocked = isRealModeBlocked(authMode, result);

  useEffect(() => {
    if (sipResult) return;
    let cancelled = false;
    void (async () => {
      const loaded = await fetchSipConfig();
      if (!cancelled) setInternalResult(loaded);
    })();
    return () => {
      cancelled = true;
    };
  }, [sipResult]);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  useEffect(() => {
    if (callState === "active") {
      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callState]);

  const failClosed = useCallback(
    (message: string) => {
      sessionRef.current = null;
      setLineError(message);
      setCallState("ended");
      window.setTimeout(() => {
        setCallState("idle");
        setDuration(0);
      }, 900);
    },
    [],
  );

  const simulateCall = useCallback(() => {
    if (!allowSimulation) return;
    setLineError(null);
    setDuration(0);
    setCallState("connecting");
    onCallStart?.();
    window.setTimeout(() => setCallState("ringing"), 800);
    window.setTimeout(() => setCallState("active"), 2500);
  }, [allowSimulation, onCallStart]);

  const startSipCall = useCallback(async () => {
    if (!sipConfig?.configured || !phoneNumber) {
      if (allowSimulation) {
        simulateCall();
        return;
      }
      failClosed(labels.sipRequired);
      return;
    }
    setLineError(null);
    setCallState("connecting");
    setDuration(0);
    onCallStart?.();

    try {
      const sip = await import("sip.js");
      const { UserAgent, Registerer, Inviter, SessionState } = sip;

      const domain = sipConfig.domain!;
      const target = UserAgent.makeURI(`sip:${phoneNumber}@${domain}`);
      if (!target) {
        if (allowSimulation) {
          simulateCall();
          return;
        }
        failClosed(labels.sipConfigError ?? labels.sipRequired);
        return;
      }

      const userAgent = new UserAgent({
        uri: UserAgent.makeURI(sipConfig.uri!)!,
        ...(sipConfig.callerId ? { displayName: sipConfig.callerId } : {}),
        transportOptions: { server: sipConfig.wsUrl! },
        authorizationUsername: sipConfig.username!,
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
        if (state === SessionState.Terminated) {
          setCallState("ended");
          onCallEnd?.(durationRef.current);
        }
      });

      await inviter.invite();
      setCallState((current) => (current === "connecting" ? "ringing" : current));
    } catch {
      if (allowSimulation) {
        simulateCall();
        return;
      }
      failClosed(labels.sipConfigError ?? labels.sipRequired);
    }
  }, [sipConfig, phoneNumber, onCallStart, onCallEnd, simulateCall, allowSimulation, failClosed, labels]);

  const startCall = useCallback(() => {
    if (disabled || !phoneNumber || realModeBlocked) return;
    void (async () => {
      try {
        await onDialIntent?.();
      } catch {
        return;
      }
      // Server trunk: parent owns the live call; softphone only reflects intent.
      if (sipConfig?.dialMode === "server") {
        if (!onDialIntent) return;
        setLineError(null);
        setCallState("connecting");
        onCallStart?.();
        return;
      }
      if (sipConfig?.configured) void startSipCall();
      else if (allowSimulation) simulateCall();
    })();
  }, [
    disabled,
    phoneNumber,
    realModeBlocked,
    sipConfig,
    startSipCall,
    simulateCall,
    allowSimulation,
    onDialIntent,
    onCallStart,
  ]);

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
    const endedDuration = durationRef.current;
    setCallState("ended");
    onCallEnd?.(endedDuration);
    window.setTimeout(() => {
      setCallState("idle");
      setDuration(0);
    }, 600);
  }, [onCallEnd]);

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
    ? blockedCopy(labels, result)
    : sipConfig?.dialMode === "server" || sipReady
      ? labels.sipReady
      : labels.sipSimulated;

  return (
    <div
      className={`${styles.panel} ${styles[`state_${callState}`] ?? ""}`}
      data-testid="agent-softphone"
      data-call-state={callState}
      data-blocked={realModeBlocked ? "true" : "false"}
    >
      <div className={styles.head}>
        <div>
          <p className={styles.title}>{leadName ?? phoneNumber}</p>
          {numberEditable && !onCall ? (
            <label className={styles.numberEdit}>
              <span className={styles.numberEditLabel}>{labels.numberLabel ?? labels.dial}</span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                className={styles.numberInput}
                value={phoneNumber}
                disabled={disabled || realModeBlocked}
                onChange={(e) => onPhoneChange?.(e.target.value)}
                aria-label={labels.numberLabel ?? "Phone"}
              />
            </label>
          ) : (
            <p className={styles.sub}>{phoneNumber}</p>
          )}
        </div>
        <span className={`${styles.badge}${realModeBlocked ? ` ${styles.badgeWarn}` : ""}`}>
          {badgeLabel}
        </span>
      </div>

      {realModeBlocked ? (
        <p className={styles.blockedNote} data-testid="softphone-blocked">
          {blockedCopy(labels, result)}
        </p>
      ) : null}

      {lineError && !realModeBlocked ? <p className={styles.blockedNote}>{lineError}</p> : null}

      <div className={styles.statusRow}>
        <span className={`${styles.state} ${styles[`pill_${callState}`] ?? ""}`}>
          {stateLabel[callState]}
        </span>
        {onCall ? <span className={styles.timer}>{formatDuration(duration)}</span> : null}
      </div>

      <div className={styles.actions}>
        {!onCall ? (
          showIdleDial ? (
            <button
              type="button"
              className={styles.dialBtn}
              disabled={disabled || !phoneNumber || realModeBlocked}
              onClick={startCall}
            >
              <IconPhone className={styles.actionIcon} />
              <span>{labels.dial}</span>
            </button>
          ) : (
            <p className={styles.idleHint}>{stateLabel.idle}</p>
          )
        ) : (
          <>
            <button
              type="button"
              className={`${styles.iconBtn}${callState === "muted" ? ` ${styles.iconBtnActive}` : ""}`}
              onClick={() => setCallState((s) => (s === "muted" ? "active" : "muted"))}
              aria-label={labels.mute}
              disabled={authMode === "real"}
              title={authMode === "real" ? "Mute is NOT_SUPPORTED until the agent media bridge exists." : undefined}
            >
              {callState === "muted" ? (
                <IconMicOff className={styles.actionIcon} />
              ) : (
                <IconMic className={styles.actionIcon} />
              )}
              <span>{labels.mute}</span>
            </button>
            <button
              type="button"
              className={`${styles.iconBtn}${callState === "on_hold" ? ` ${styles.iconBtnActive}` : ""}`}
              onClick={() => setCallState((s) => (s === "on_hold" ? "active" : "on_hold"))}
              aria-label={labels.hold}
              disabled={authMode === "real"}
              title={authMode === "real" ? "Hold is NOT_SUPPORTED until the agent media bridge exists." : undefined}
            >
              {callState === "on_hold" ? (
                <IconPlay className={styles.actionIcon} />
              ) : (
                <IconHold className={styles.actionIcon} />
              )}
              <span>{labels.hold}</span>
            </button>
            <button type="button" className={styles.hangupBtn} onClick={endCall}>
              <IconPhoneOff className={styles.actionIcon} />
              <span>{labels.hangup}</span>
            </button>
          </>
        )}
        <button
          type="button"
          className={styles.keypadBtn}
          onClick={() => setKeypadOpen((v) => !v)}
          aria-expanded={keypadOpen}
          aria-label={labels.keypad ?? "#"}
        >
          <IconKeypad className={styles.actionIcon} />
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
