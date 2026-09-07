"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { can, type RoleCode } from "@atlascall/rbac";
import styles from "./agent.module.css";
import shared from "@/components/module-page.module.css";
import { ModuleInfo } from "@/components/module-info";
import { useToast } from "@/components/app-toast";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import {
  AGENT_STATS,
  EMPTY_AGENT_STATS,
  CURRENT_LEAD,
  EMPTY_LEAD,
  CALL_HISTORY,
  NEXT_LEAD,
  CURRENT_CAMPAIGN,
  type CurrentLead,
} from "@/demo/agent-data";
import { ScriptaPanel } from "@/components/scripta/scripta-panel";
import { AgentNotes } from "@/components/agent-notes";
import { MediaDiagnosticsPanel } from "@/components/telephony/media-diagnostics-panel";
import { pollTestCallStatus } from "@/lib/telephony/poll-test-call";
import { formatDialError } from "@/lib/telephony/format-dial-error";
import {
  dispositionForUnansweredStatus,
  isAnsweredTelephonyStatus,
} from "@/lib/telephony/auto-disposition";
import {
  IconHold,
  IconKeypad,
  IconMic,
  IconMicOff,
  IconPhone,
  IconPhoneOff,
  IconPlay,
  IconTransfer,
} from "@/components/softphone/call-control-icons";
import { SoftphonePanel } from "@/components/softphone/softphone-panel";
import { ManualDialPad } from "@/components/softphone/manual-dial-pad";
import { Dialer } from "@/components/dialer/dialer";
import { demoPersonaForRole } from "@/lib/demo-persona";
import type { AuthMode } from "@/auth/session-config";
import { AGENT_CRITICAL_UI, fetchSipConfig, isRealModeBlocked, type SipLoadResult } from "@/lib/telephony/sip-client";

type CallState = "idle" | "dialing" | "ringing" | "connected" | "on_hold" | "ending";
type PhoneStatus = "disconnected" | "connecting" | "connected" | "error";

const DISPOSITION_VALUES = [
  "interested",
  "not_interested",
  "callback",
  "voicemail",
  "wrong_number",
  "no_answer",
  "busy",
  "do_not_call",
] as const;

const HOTKEY_DISPOSITIONS = [
  { hotkey: "1", value: "interested", variant: "success" },
  { hotkey: "2", value: "callback", variant: "info" },
  { hotkey: "3", value: "no_answer", variant: "neutral" },
  { hotkey: "4", value: "not_interested", variant: "warning" },
  { hotkey: "5", value: "do_not_call", variant: "danger" },
] as const;

type AgentPhase = "ready" | "on_call" | "wrapup";

/** Must match API BREAK_CODES in dialer.dto.ts */
const PAUSE_REASON_CODES = [
  "lunch",
  "break",
  "meeting",
  "training",
  "technical_issue",
  "after_call_work",
] as const;

function pauseReasonLabel(dict: Dictionary, code: string): string {
  const ui = dict.agentUi;
  const map: Record<string, string> = {
    break: ui.pauseBreak,
    lunch: ui.pauseLunch,
    training: ui.pauseTraining,
    meeting: ui.pauseMeeting,
    technical_issue: "Technical issue",
    after_call_work: "After-call work",
  };
  return map[code] ?? code;
}

function getAgentPhase(callState: CallState, showDisposition: boolean): AgentPhase {
  if (showDisposition) return "wrapup";
  if (callState === "connected" || callState === "ringing" || callState === "dialing" || callState === "on_hold" || callState === "ending") {
    return "on_call";
  }
  return "ready";
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function formatDate(iso: string, locale: Locale): string {
  const d = new Date(iso);
  const tag = locale === "sq" ? "sq-AL" : locale === "fr" ? "fr-FR" : "en-GB";
  return d.toLocaleDateString(tag, {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dispositionLabel(dict: Dictionary, value: string): string {
  const ui = dict.agentUi;
  const map: Record<string, string> = {
    interested: ui.dispInterested,
    not_interested: ui.dispNotInterested,
    callback: ui.dispCallback,
    voicemail: ui.dispVoicemail,
    wrong_number: ui.dispWrongNumber,
    no_answer: ui.dispNoAnswer,
    busy: ui.dispBusy,
    do_not_call: ui.dispDoNotCall,
  };
  return map[value] ?? value.replace("_", " ");
}

function CallControls({
  callState,
  callSeconds,
  onDial,
  onHangup,
  muted,
  onMute,
  onHold,
  onTransfer,
  onDtmf,
  mediaUnsupported,
  dict,
}: {
  callState: CallState;
  callSeconds: number;
  onDial: () => void;
  onHangup: () => void;
  muted: boolean;
  onMute: () => void;
  onHold: () => void;
  onTransfer: () => void;
  onDtmf: () => void;
  /** LIVE signaling-only: mute/hold/transfer/DTMF have no media path. */
  mediaUnsupported?: boolean;
  dict: Dictionary;
}) {
  const ui = dict.agentUi;
  const statusText =
    callState === "idle"
      ? ui.ready
      : callState === "dialing"
        ? ui.dialing
        : callState === "ringing"
          ? ui.ringing
          : callState === "connected"
            ? ui.connected
            : callState === "on_hold"
              ? ui.onHold
              : ui.ending;

  const primaryLabel =
    callState === "idle"
      ? ui.startCall
      : callState === "dialing" || callState === "ringing"
        ? ui.cancel
        : ui.endCall;
  const isOnCall =
    callState === "connected" || callState === "ringing" || callState === "dialing";

  return (
    <div className={styles.callControls}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{ui.callControls}</h2>
        {(callState === "connected" || callState === "on_hold") && (
          <span className={styles.callTimer}>{formatDuration(callSeconds)}</span>
        )}
      </div>
      <div className={styles.cardBody}>
        <div className={styles.callStatusBar}>
          <span className={`${styles.callStatus} ${styles[callState]}`}>{statusText}</span>
        </div>
        <div className={styles.callButtons}>
          <button
            className={`${styles.callButtonPrimary} ${callState === "idle" ? styles.dial : styles.hangup}`}
            onClick={isOnCall ? onHangup : onDial}
            type="button"
            disabled={callState === "ending"}
          >
            {callState === "idle" ? <IconPhone className={styles.btnIcon} /> : <IconPhoneOff className={styles.btnIcon} />}
            <span>{primaryLabel}</span>
          </button>
          <div className={styles.callButtonRow}>
            <button
              className={`${styles.callButtonSecondary}${muted ? " " + styles.active : ""}`}
              onClick={onMute}
              type="button"
              disabled={mediaUnsupported || !isOnCall}
              title={mediaUnsupported ? ui.muteSoon : undefined}
            >
              {muted ? <IconMicOff className={styles.btnIcon} /> : <IconMic className={styles.btnIcon} />}
              <span>{muted ? ui.unmute : ui.mute}</span>
            </button>
            <button
              className={`${styles.callButtonSecondary}${callState === "on_hold" ? " " + styles.active : ""}`}
              onClick={onHold}
              type="button"
              disabled={mediaUnsupported || (callState !== "connected" && callState !== "on_hold")}
              title={mediaUnsupported ? ui.holdSoon : undefined}
            >
              {callState === "on_hold" ? <IconPlay className={styles.btnIcon} /> : <IconHold className={styles.btnIcon} />}
              <span>{callState === "on_hold" ? ui.resume : ui.hold}</span>
            </button>
            <button
              className={styles.callButtonSecondary}
              onClick={onTransfer}
              type="button"
              disabled={mediaUnsupported || callState !== "connected"}
              title={mediaUnsupported ? ui.transferSoon : undefined}
            >
              <IconTransfer className={styles.btnIcon} />
              <span>{ui.transfer}</span>
            </button>
            <button
              className={styles.callButtonSecondary}
              onClick={onDtmf}
              type="button"
              disabled={mediaUnsupported || callState !== "connected"}
              title={mediaUnsupported ? ui.dtmfSoon : undefined}
            >
              <IconKeypad className={styles.btnIcon} />
              <span>{ui.dtmf}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DispositionPanel({
  dict,
  onSave,
  onCancel,
  locked = false,
}: {
  dict: Dictionary;
  onSave: (disposition: string, callbackDate?: string, notes?: string, callbackIn?: string) => void;
  onCancel: () => void;
  locked?: boolean;
}) {
  const ui = dict.agentUi;
  const [disposition, setDisposition] = useState("");
  const [callbackDate, setCallbackDate] = useState("");
  const [callbackTime, setCallbackTime] = useState("");
  const [callbackIn, setCallbackIn] = useState<string>("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      const match = HOTKEY_DISPOSITIONS.find((d) => d.hotkey === e.key);
      if (match) {
        e.preventDefault();
        setDisposition(match.value);
      }
      if (e.key === "Enter" && disposition) {
        e.preventDefault();
        onSave(
          disposition,
          callbackDate ? `${callbackDate}T${callbackTime || "09:00"}` : undefined,
          notes,
          callbackIn || (callbackDate ? "custom" : undefined),
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, disposition, callbackDate, callbackTime, notes, callbackIn, onSave]);

  const variantClass = (value: string, variant: string) => {
    const selected = disposition === value;
    const base = `${styles.dispoBtn}${selected ? ` ${styles.dispoBtnSelected}` : ""}`;
    if (variant === "success") return `${base} ${styles.dispoBtnSuccess}`;
    if (variant === "danger") return `${base} ${styles.dispoBtnDanger}`;
    return base;
  };

  return (
    <div className={`${styles.dispositionPanel}${locked ? ` ${styles.dispoPanelLocked}` : ""}`}>
      <div className={styles.cardBody}>
        <h3 className={styles.dispositionTitle}>{ui.saveDisposition}</h3>
        <p className={styles.dispoHint}>{ui.dispoHint ?? "Press 1–5 or click an outcome"}</p>
        <div className={styles.dispoGrid} role="group" aria-label={ui.resultLabel}>
          {HOTKEY_DISPOSITIONS.map(({ hotkey, value, variant }) => (
            <button
              key={value}
              type="button"
              className={variantClass(value, variant)}
              disabled={locked}
              onClick={() => setDisposition(value)}
              aria-pressed={disposition === value}
            >
              <span>{dispositionLabel(dict, value)}</span>
              <kbd className={styles.dispoKbd}>{hotkey}</kbd>
            </button>
          ))}
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>{ui.moreResults ?? "More results"}</label>
          <select
            className={styles.fieldSelect}
            value={disposition}
            onChange={(e) => setDisposition(e.target.value)}
            disabled={locked}
          >
            <option value="">{ui.selectResult}</option>
            {DISPOSITION_VALUES.map((value) => (
              <option key={value} value={value}>
                {dispositionLabel(dict, value)}
              </option>
            ))}
          </select>
        </div>
          {disposition === "callback" && (
            <div className={styles.callbackFields}>
              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>{ui.quickCallback ?? "Quick schedule"}</span>
                <div className={styles.quickChips}>
                  {[
                    { id: "1h", label: ui.callbackIn1h ?? "In 1 hour" },
                    { id: "3h", label: ui.callbackIn3h ?? "In 3 hours" },
                    { id: "tomorrow_10am", label: ui.callbackTomorrow ?? "Tomorrow 10:00" },
                  ].map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      className={`${styles.chip} ${callbackIn === id ? styles.chipActive : ""}`}
                      onClick={() => {
                        setCallbackIn(id);
                        setCallbackDate("");
                        setCallbackTime("");
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>{ui.dateLabel}</label>
                <input
                  type="date"
                  className={styles.fieldInput}
                  value={callbackDate}
                  onChange={(e) => {
                    setCallbackDate(e.target.value);
                    setCallbackIn("custom");
                  }}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>{ui.timeLabel}</label>
                <input
                  type="time"
                  className={styles.fieldInput}
                  value={callbackTime}
                  onChange={(e) => {
                    setCallbackTime(e.target.value);
                    setCallbackIn("custom");
                  }}
                />
              </div>
            </div>
          )}
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>{ui.notesLabel}</label>
            <textarea
              className={styles.noteTextarea}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={ui.placeholderDiscussed}
              rows={3}
            />
          </div>
          <button
            className={styles.saveButton}
            onClick={() =>
              onSave(
                disposition,
                callbackDate ? `${callbackDate}T${callbackTime || "09:00"}` : undefined,
                notes,
                callbackIn || (callbackDate ? "custom" : undefined),
              )
            }
            disabled={!disposition || locked}
            type="button"
          >
            {ui.saveAndNext ?? ui.saveDisposition}
          </button>
          <button className={styles.saveButtonSecondary} onClick={onCancel} type="button" disabled={locked}>
            {dict.common.cancel}
          </button>
      </div>
    </div>
  );
}

function mapApiLead(raw: Record<string, unknown>): CurrentLead {
  const lead: CurrentLead = {
    id: String(raw.id ?? ""),
    firstName: String(raw.firstName ?? ""),
    lastName: String(raw.lastName ?? ""),
    company: raw.company ? String(raw.company) : null,
    phone: String(raw.phone ?? ""),
    email: raw.email ? String(raw.email) : null,
    status: String(raw.status ?? "new"),
    priority: String(raw.priority ?? "normal"),
    consentStatus: String(raw.consentStatus ?? "unknown"),
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    lastContactAt: raw.lastContactAt ? String(raw.lastContactAt) : raw.lastCallAt ? String(raw.lastCallAt) : null,
    attemptCount: Number(raw.attemptCount ?? 0),
  };
  if (raw.jobTitle) lead.jobTitle = String(raw.jobTitle);
  return lead;
}

type CallHistoryItem = {
  id: string;
  date: string;
  durationSec: number;
  disposition: string;
  notes: string;
};

type Props = {
  locale: Locale;
  dict: Dictionary;
  role: RoleCode;
  authMode: AuthMode;
};

export function AgentClient({ locale, dict, role, authMode }: Props) {
  const ui = dict.agentUi;
  const mi = dict.moduleInfo;
  const searchParams = useSearchParams();
  const persona = demoPersonaForRole(role);
  const { notify } = useToast();
  const canEditScript =
    role === "AGENT" ||
    role === "TENANT_ADMIN" ||
    role === "SUPERVISOR" ||
    role === "PLATFORM_SUPER_ADMIN";
  const usePersonalCopy = role === "AGENT";

  const [lead, setLead] = useState<CurrentLead>(authMode === "real" ? EMPTY_LEAD : CURRENT_LEAD);
  const [callHistory, setCallHistory] = useState<CallHistoryItem[]>(
    authMode === "real" ? [] : CALL_HISTORY,
  );
  const [stats, setStats] = useState(authMode === "real" ? EMPTY_AGENT_STATS : AGENT_STATS);
  const [campaignName, setCampaignName] = useState(
    authMode === "real" ? "—" : CURRENT_CAMPAIGN.name,
  );

  const [callState, setCallState] = useState<CallState>("idle");
  const [phoneStatus, setPhoneStatus] = useState<PhoneStatus>(
    authMode === "real" ? "disconnected" : "connected",
  );
  const [reconnectHint, setReconnectHint] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [showDisposition, setShowDisposition] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  const [showNotif, setShowNotif] = useState(false);
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [agentPaused, setAgentPaused] = useState(false);
  const [presenceKnown, setPresenceKnown] = useState(authMode !== "real");
  const [shiftHint, setShiftHint] = useState<string | null>(null);
  const [pauseReason, setPauseReason] = useState<string>("");
  const [sipResult, setSipResult] = useState<SipLoadResult>({ status: "loading", config: null });
  const [wrapUpSeconds, setWrapUpSeconds] = useState(0);
  const [manualPhone, setManualPhone] = useState(authMode === "real" ? "" : CURRENT_LEAD.phone);
  const [dialDefaults, setDialDefaults] = useState<{
    trunk: string | null;
    callerId: string | null;
  } | null>(null);
  const [sipTrunkHint, setSipTrunkHint] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wrapUpTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const callAnsweredRef = useRef(false);
  const autoWrappingRef = useRef(false);
  const activeCampaignIdRef = useRef(activeCampaignId);
  activeCampaignIdRef.current = activeCampaignId;
  const currentCallIdRef = useRef(currentCallId);
  currentCallIdRef.current = currentCallId;

  useEffect(() => {
    if (authMode !== "real") return;
    let cancelled = false;
    void fetch("/api/proxy/telephony/health", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          data?: { ok?: boolean; health?: string; detail?: string };
        };
      })
      .then((json) => {
        if (cancelled) return;
        const ok =
          json?.data?.ok === true ||
          json?.data?.health === "healthy" ||
          json?.data?.health === "degraded";
        setPhoneStatus(ok ? "connected" : "disconnected");
        if (!ok) {
          setSipTrunkHint(
            json?.data?.detail ||
              "SIP trunk is not registered — outbound calls will fail until CommPeak REGISTER succeeds.",
          );
        } else {
          setSipTrunkHint(null);
        }
      })
      .catch(() => {
        if (!cancelled) setPhoneStatus("disconnected");
      });
    return () => {
      cancelled = true;
    };
  }, [authMode]);

  const refreshTrunkStatus = async () => {
    if (authMode !== "real") {
      setPhoneStatus("connected");
      return;
    }
    try {
      const res = await fetch("/api/proxy/telephony/health", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as {
        data?: { ok?: boolean; health?: string; detail?: string };
      } | null;
      const ok =
        res.ok &&
        (json?.data?.ok === true ||
          json?.data?.health === "healthy" ||
          json?.data?.health === "degraded");
      setPhoneStatus(ok ? "connected" : "disconnected");
      if (!ok) {
        setReconnectHint(
          json?.data?.detail ??
            "Telephony NOT CONFIGURED or PROVIDER OFFLINE. Check Integrations → SIP health.",
        );
      }
    } catch {
      setPhoneStatus("disconnected");
      setReconnectHint("Could not reach telephony health. API may be cold-starting.");
    }
  };

  useEffect(() => {
    if (authMode !== "real") return;
    let cancelled = false;
    void fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          data?: {
            telephony?: {
              integrationLabel?: string | null;
              callerIdE164?: string | null;
            } | null;
          };
        };
      })
      .then((json) => {
        if (cancelled || !json?.data?.telephony) return;
        setDialDefaults({
          trunk: json.data.telephony.integrationLabel ?? null,
          callerId: json.data.telephony.callerIdE164 ?? null,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [authMode]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const loaded = await fetchSipConfig();
      if (!cancelled) setSipResult(loaded);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (authMode !== "real") return;
    void (async () => {
      const res = await fetch("/api/proxy/campaigns?limit=20");
      if (!res.ok) return;
      const json = await res.json();
      const running = (json.data?.campaigns ?? []).find((c: { state: string }) => c.state === "running")
        ?? (json.data?.campaigns ?? [])[0];
      if (running) {
        setActiveCampaignId(running.id);
        setCampaignName(running.name ?? CURRENT_CAMPAIGN.name);
      }
    })();
  }, [authMode]);

  useEffect(() => {
    if (authMode !== "real") return;
    const leadId = searchParams.get("leadId") ?? searchParams.get("lead");
    if (!leadId) return;
    void (async () => {
      const res = await fetch(`/api/proxy/leads/${leadId}`);
      if (!res.ok) return;
      const json = await res.json();
      if (json.data) setLead(mapApiLead(json.data));
      if (json.data?.phone) setManualPhone(String(json.data.phone));
    })();
  }, [authMode, searchParams]);

  useEffect(() => {
    if (authMode !== "real" || !lead.id) return;
    void (async () => {
      const res = await fetch(`/api/proxy/leads/${lead.id}/history`);
      if (!res.ok) return;
      const json = await res.json();
      const { mergeLeadTimeline } = await import("@/lib/leads/lead-timeline");
      setCallHistory(
        mergeLeadTimeline(json.data).map((item) => ({
          id: item.id,
          date: item.at,
          durationSec: 0,
          disposition: `${item.kind}: ${item.title}`,
          notes: item.detail ?? item.meta ?? "",
        })),
      );
    })();
  }, [authMode, lead.id]);

  useEffect(() => {
    if (authMode !== "real") return;
    let cancelled = false;
    void (async () => {
      const res = await fetch("/api/proxy/dialer/presence", { cache: "no-store" });
      if (!res.ok || cancelled) return;
      const json = await res.json().catch(() => null);
      const status = String(json?.data?.status ?? "offline");
      if (cancelled) return;
      setAgentPaused(status === "paused" || status === "offline");
      setPauseReason(String(json?.data?.pauseReason ?? ""));
      setPresenceKnown(true);
      if (status === "offline") {
        setShiftHint("You are offline. Start shift (Go ready) before dialing.");
      } else if (status === "paused") {
        setShiftHint("You are on break. Resume before dialing.");
      } else {
        setShiftHint(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authMode]);

  useEffect(() => {
    if (authMode !== "real") return;
    void (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [reportsRes, callbacksRes] = await Promise.all([
        fetch(`/api/proxy/reports/summary?from=${today}&to=${today}`),
        fetch("/api/proxy/callbacks?status=due"),
      ]);
      if (reportsRes.ok) {
        const json = await reportsRes.json();
        const overview = json.data?.overview;
        setStats((prev) => ({
          ...prev,
          callsToday: overview?.totalCalls ?? prev.callsToday,
          talkTimeMinutes: overview?.totalTalkMinutes ?? prev.talkTimeMinutes,
        }));
      }
      if (callbacksRes.ok) {
        const json = await callbacksRes.json();
        const items = json.data?.callbacks ?? json.data ?? [];
        const due = Array.isArray(items) ? items.length : 0;
        setStats((prev) => ({ ...prev, callbacksDue: due }));
      }
    })();
  }, [authMode]);

  const roleBanner = useMemo(() => {
    if (role === "SUPERVISOR") return ui.supervisorBanner;
    if (role === "TENANT_ADMIN" || role === "PLATFORM_SUPER_ADMIN") return ui.adminBanner;
    return authMode === "demo" ? ui.demoSimulatedCall : null;
  }, [authMode, role, ui]);

  useEffect(() => {
    if (callState === "connected") {
      timerRef.current = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      if (callState === "idle") setCallSeconds(0);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callState]);

  const needsAgentStatusPoll =
    authMode === "real" &&
    Boolean(currentCallId) &&
    (callState === "dialing" || callState === "ringing");

  const dialNextLead = async () => {
    const campaignId = activeCampaignIdRef.current;
    if (authMode !== "real" || !campaignId) return;
    setCallState("dialing");
    setPhoneStatus("connecting");
    callAnsweredRef.current = false;
    const res = await fetch("/api/proxy/dialer/dial", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ campaignId }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      notify(json?.error?.message ?? ui.phoneError, "error");
      setCallState("idle");
      void refreshTrunkStatus();
      return;
    }
    applyDialResponse(json.data ?? {});
  };

  const autoWrapUnanswered = async (callId: string, disposition: "busy" | "no_answer") => {
    if (autoWrappingRef.current) return;
    autoWrappingRef.current = true;
    try {
      setShowDisposition(false);
      setCallState("idle");
      void refreshTrunkStatus();
      const res = await fetch("/api/proxy/dialer/wrap-up", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ callId, disposition }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        // Free test-calls may not be dialer-owned — still clear the desk.
        setCurrentCallId(null);
        notify(
          disposition === "busy" ? ui.autoBusySaved : ui.autoNoAnswerSaved,
          "info",
        );
        return;
      }
      setCurrentCallId(null);
      setCallSeconds(0);
      notify(
        disposition === "busy" ? ui.autoBusyNext : ui.autoNoAnswerNext,
        "info",
      );
      if (activeCampaignIdRef.current) {
        window.setTimeout(() => {
          void dialNextLead();
        }, 400);
      }
    } finally {
      autoWrappingRef.current = false;
    }
  };

  useEffect(() => {
    if (!needsAgentStatusPoll || !currentCallId) return;
    const ac = new AbortController();
    const callId = currentCallId;
    void pollTestCallStatus({
      callId,
      signal: ac.signal,
      intervalMs: 2500,
      onStatus: (status, payload) => {
        if (isAnsweredTelephonyStatus(status)) {
          callAnsweredRef.current = true;
          setCallState("connected");
          return false;
        }
        if (status === "failed") {
          notify(
            formatDialError(
              { data: { detail: payload.detail, diagnostic: payload.diagnostic } },
              ui.phoneError,
            ),
            "error",
          );
          void refreshTrunkStatus();
          if (!callAnsweredRef.current) {
            void autoWrapUnanswered(callId, "no_answer");
          } else {
            setCallState("idle");
            setPhoneStatus("connected");
            setCurrentCallId(null);
          }
          return false;
        }
        const unanswered = dispositionForUnansweredStatus(status);
        if (unanswered && !callAnsweredRef.current) {
          void autoWrapUnanswered(callId, unanswered);
          return false;
        }
        if (status === "ended" || status === "completed") {
          setCallState("idle");
          setPhoneStatus("connected");
          setCurrentCallId(null);
          return false;
        }
        setCallState("ringing");
        return true;
      },
    });
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- wrap helpers use refs
  }, [needsAgentStatusPoll, currentCallId]);

  useEffect(() => {
    if (showDisposition) {
      setWrapUpSeconds(0);
      wrapUpTimerRef.current = setInterval(() => setWrapUpSeconds((s) => s + 1), 1000);
    } else {
      if (wrapUpTimerRef.current) clearInterval(wrapUpTimerRef.current);
      setWrapUpSeconds(0);
    }
    return () => {
      if (wrapUpTimerRef.current) clearInterval(wrapUpTimerRef.current);
    };
  }, [showDisposition]);

  const setPresence = async (status: "ready" | "paused" | "offline", reason?: string) => {
    if (authMode !== "real") {
      setAgentPaused(status === "paused");
      setPauseReason(reason ?? "");
      setPresenceKnown(true);
      setShiftHint(null);
      return;
    }
    const res = await fetch("/api/proxy/dialer/presence", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        status,
        pauseReason: reason,
        campaignId: activeCampaignId ?? undefined,
      }),
    });
    if (!res.ok) {
      notify("Could not update presence", "error");
      return;
    }
    setAgentPaused(status === "paused" || status === "offline");
    setPauseReason(reason ?? "");
    setPresenceKnown(true);
    if (status === "ready") setShiftHint(null);
    else if (status === "offline") setShiftHint("You are offline. Start shift (Go ready) before dialing.");
    else setShiftHint("You are on break. Resume before dialing.");
  };

  const handlePause = async (reason: string) => {
    await setPresence("paused", reason);
    notify(`${ui.onHold}: ${pauseReasonLabel(dict, reason)}`, "info");
  };

  const handleResume = async () => {
    await setPresence("ready");
    notify(ui.ready, "success");
  };

  const sipBlocked = isRealModeBlocked(authMode, sipResult);

  const normalizeDestination = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed.startsWith("+")) return trimmed;
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length >= 10) return `+${digits}`;
    return trimmed;
  };

  const applyDialResponse = (data: {
    blocked?: boolean;
    reasons?: string[];
    call?: { id?: string; status?: string };
    lead?: Record<string, unknown>;
    callId?: string;
    status?: string;
    detail?: string | null;
    diagnostic?: { message?: string; operatorAction?: string } | null;
  }) => {
    if (data?.blocked) {
      notify(data.reasons?.join(", ") ?? "Blocked", "error");
      setCallState("idle");
      void refreshTrunkStatus();
      return false;
    }
    callAnsweredRef.current = false;
    setShowDisposition(false);
    setCurrentCallId(data?.call?.id ?? data?.callId ?? null);
    if (data?.lead) {
      const mapped = mapApiLead(data.lead);
      setLead(mapped);
      setManualPhone(mapped.phone);
    }
    setPhoneStatus("connected");
    const status = data?.call?.status ?? data?.status;
    if (isAnsweredTelephonyStatus(status ?? "")) {
      callAnsweredRef.current = true;
      setCallState("connected");
    } else if (status === "busy" || status === "no_answer") {
      const callId = data?.call?.id ?? data?.callId;
      setCallState("idle");
      if (callId) {
        void autoWrapUnanswered(callId, status === "busy" ? "busy" : "no_answer");
      }
    } else if (status === "ended" || status === "failed" || status === "completed") {
      const callId = data?.call?.id ?? data?.callId;
      setCallState("idle");
      if (status === "failed") {
        notify(formatDialError({ data }, ui.phoneError), "error");
        void refreshTrunkStatus();
        if (callId) {
          void autoWrapUnanswered(callId, "no_answer");
        }
      }
    } else {
      setCallState("ringing");
    }
    return true;
  };

  const simulateLocalDial = () => {
    setCallState("dialing");
    setPhoneStatus("connecting");
    window.setTimeout(() => {
      setPhoneStatus("connected");
      setCallState("ringing");
      window.setTimeout(() => setCallState("connected"), 3000);
    }, 1500);
  };

  const handleDial = async () => {
    if (phoneStatus !== "connected" && authMode === "demo") return;
    if (role === "SUPERVISOR" && authMode === "demo") {
      notify(ui.supervisorBanner, "info");
    }

    if (authMode === "real") {
      if (!activeCampaignId) {
        // No campaign — place a free outbound via telephony service.
        const destination = normalizeDestination(lead.phone || manualPhone);
        if (destination.replace(/\D/g, "").length < 8) {
          notify(ui.manualDialInvalid, "error");
          return;
        }
        setCallState("dialing");
        setPhoneStatus("connecting");
        const res = await fetch("/api/telephony/test-call", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ destination }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.data) {
          notify(formatDialError(json, ui.phoneError), "error");
          setCallState("idle");
          void refreshTrunkStatus();
          return;
        }
        applyDialResponse(json.data);
        return;
      }
      setCallState("dialing");
      setPhoneStatus("connecting");
      const res = await fetch("/api/proxy/dialer/dial", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ campaignId: activeCampaignId }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        notify(formatDialError(json, ui.phoneError), "error");
        setCallState("idle");
        void refreshTrunkStatus();
        return;
      }
      applyDialResponse(json.data ?? {});
      return;
    }

    simulateLocalDial();
  };

  const handleManualDial = async (
    phoneOverride?: string,
    opts?: { skipLocalSim?: boolean },
  ) => {
    if (phoneStatus !== "connected" && authMode === "demo") {
      throw new Error("phone_disconnected");
    }
    if (agentPaused) {
      throw new Error("paused");
    }
    const raw = (phoneOverride ?? manualPhone).trim();
    const destination = normalizeDestination(raw);
    const digits = destination.replace(/\D/g, "");
    if (digits.length < 8) {
      notify(ui.manualDialInvalid, "error");
      throw new Error("invalid_phone");
    }

    setLead((prev) => ({
      ...prev,
      phone: destination,
    }));
    setManualPhone(destination);

    if (authMode === "real") {
      setCallState("dialing");
      setPhoneStatus("connecting");
      if (activeCampaignId) {
        const res = await fetch("/api/proxy/dialer/manual-dial", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            campaignId: activeCampaignId,
            phone: destination,
            leadId:
              lead.id &&
              !String(lead.id).startsWith("demo") &&
              !String(lead.id).startsWith("manual-")
                ? lead.id
                : undefined,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          notify(formatDialError(json, ui.phoneError), "error");
          setCallState("idle");
          void refreshTrunkStatus();
          throw new Error("dial_failed");
        }
        if (!applyDialResponse(json.data ?? {})) throw new Error("blocked");
        return;
      }

      const res = await fetch("/api/telephony/test-call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ destination }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) {
        notify(formatDialError(json, ui.phoneError), "error");
        setCallState("idle");
        void refreshTrunkStatus();
        throw new Error("dial_failed");
      }
      if (!applyDialResponse(json.data)) throw new Error("blocked");
      return;
    }

    setLead((prev) => ({
      ...prev,
      id: String(prev.id).startsWith("manual-") ? prev.id : `manual-${Date.now()}`,
      phone: destination,
      firstName: prev.company ? prev.firstName : "Manual",
      lastName: prev.company ? prev.lastName : "Dial",
      company: prev.company ?? ui.manualDialTitle,
    }));
    if (!opts?.skipLocalSim) simulateLocalDial();
  };

  const handleHangup = () => {
    const wasConnected = callState === "connected" || callState === "on_hold";
    const wasSetup = callState === "ringing" || callState === "dialing";
    const callId = currentCallIdRef.current;
    if (authMode === "real" && callId) {
      void fetch(`/api/telephony/test-call/${encodeURIComponent(callId)}/hangup`, {
        method: "POST",
      }).catch(() => undefined);
      void fetch("/api/proxy/calls/hangup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ callId }),
      }).catch(() => undefined);
    }
    if (wasConnected) {
      setCallState("ending");
      window.setTimeout(() => {
        setCallState("idle");
        setShowDisposition(true);
      }, 800);
    } else if (wasSetup && callId && !callAnsweredRef.current) {
      setCallState("ending");
      void autoWrapUnanswered(callId, "no_answer");
    } else {
      setCallState("idle");
    }
  };

  const handleSaveDisposition = async (
    disposition: string,
    callbackDate?: string,
    notes?: string,
    callbackIn?: string,
  ) => {
    if (authMode === "real" && currentCallId) {
      const res = await fetch("/api/proxy/dialer/wrap-up", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          callId: currentCallId,
          disposition,
          notes: notes ?? undefined,
          scheduleCallbackAt: callbackDate ? new Date(callbackDate).toISOString() : undefined,
          callbackIn: callbackIn ?? undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        notify(json?.error?.message ?? ui.phoneError, "error");
        return;
      }
      setCurrentCallId(null);
    }
    setShowDisposition(false);
    setCallSeconds(0);
    setCallState("idle");
    callAnsweredRef.current = false;
    notify(
      disposition === "callback" && callbackDate ? ui.callbackScheduled : ui.dispositionSaved,
      "success",
    );
    if (authMode === "real" && activeCampaignIdRef.current) {
      window.setTimeout(() => {
        void dialNextLead();
      }, 400);
    }
  };

  const handleCopyPhone = () => {
    void navigator.clipboard.writeText(lead.phone);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleReconnect = () => {
    if (authMode === "demo") {
      setPhoneStatus("connecting");
      window.setTimeout(() => setPhoneStatus("connected"), 2000);
      return;
    }
    setPhoneStatus("connecting");
    setReconnectHint(null);
    void refreshTrunkStatus();
  };

  const agentPhase = getAgentPhase(callState, showDisposition);
  const isAgentRole = role === "AGENT";

  useEffect(() => {
    if (!isAgentRole) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.key === "n" && callState === "idle" && !showDisposition) {
        e.preventDefault();
        void handleDial();
      }
      if (e.key === "m" && callState === "idle" && !showDisposition && !agentPaused) {
        e.preventDefault();
        const el = document.querySelector<HTMLInputElement>(`[data-testid="${AGENT_CRITICAL_UI.manualDial}"] input`);
        el?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isAgentRole, callState, showDisposition, agentPaused]);

  const leadDisplayName =
    `${lead.firstName} ${lead.lastName}`.trim() ||
    (authMode === "real" ? "No lead loaded" : "—");

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{dict.nav.agentDesktop}</p>
          <h1 className={shared.heroTitle}>
            {persona.name} · {dict.roles[role]}
          </h1>
          <p className={shared.heroLead}>
            {isAgentRole ? `${campaignName} · ${ui.deskSubtitle}` : campaignName}
          </p>
          {authMode === "real" && dialDefaults && (dialDefaults.trunk || dialDefaults.callerId) ? (
            <p className={shared.bannerLive} role="status">
              Dial defaults — trunk: {dialDefaults.trunk ?? "env/default"}
              {dialDefaults.callerId ? ` · CLI: ${dialDefaults.callerId}` : ""}
              . Admins set these under Users → Edit.
            </p>
          ) : null}
          {sipTrunkHint ? (
            <p className={shared.bannerLive} role="alert">
              SIP: {sipTrunkHint}
            </p>
          ) : null}
          {reconnectHint ? (
            <p className={shared.bannerLive} role="alert">
              {reconnectHint}
            </p>
          ) : null}
          {authMode === "real" && shiftHint ? (
            <p className={shared.bannerDemo} role="status" data-testid="agent-shift-hint">
              {shiftHint}{" "}
              <button type="button" className={shared.btnSecondary} onClick={() => void handleResume()}>
                Start shift
              </button>
            </p>
          ) : null}
          {authMode === "real" && presenceKnown === false ? (
            <p className={shared.bannerLive}>Checking presence…</p>
          ) : null}
        </div>
        <div className={shared.heroActions}>
          {isAgentRole ? (
            <Link href="/app/autodialer" className={styles.queueLink}>
              {ui.openAutodialer}
            </Link>
          ) : null}
          <ModuleInfo
            buttonLabel={mi.button}
            closeLabel={mi.close}
            whoLabel={mi.whoUses}
            workflowLabel={mi.workflow}
            rulesLabel={mi.rules}
            content={mi.agent}
          />
        </div>
      </header>

      {roleBanner ? <p className={styles.roleBanner}>{roleBanner}</p> : null}

      <div className={styles.workspace} data-testid={AGENT_CRITICAL_UI.workspace}>
        {isAgentRole ? (
          <>
            <div className={styles.presenceBar} role="status" aria-live="polite" data-testid={AGENT_CRITICAL_UI.callStatus}>
              {(["ready", "on_call", "wrapup"] as const).map((phase, i) => {
                const labels = { ready: ui.phaseReady, on_call: ui.phaseOnCall, wrapup: ui.phaseWrapup };
                const active = agentPhase === phase;
                const done = (["ready", "on_call", "wrapup"].indexOf(agentPhase) > i);
                return (
                  <div key={phase} className={`${styles.presenceStep}${active ? ` ${styles.presenceStepActive}` : ""}${done ? ` ${styles.presenceStepDone}` : ""}`}>
                    <span className={styles.presenceDot} />
                    {labels[phase]}
                  </div>
                );
              })}
              <div className={styles.presenceActions}>
                <span
                  className={`${styles.phoneStatus} ${styles[phoneStatus]} ${styles.phoneStatusInline}`}
                  title={ui.lineLabel}
                >
                  <span className={styles.phoneStatusDot} />
                  <span>
                    {phoneStatus === "connected"
                      ? authMode === "real"
                        ? (ui.trunkReady ?? "Trunk ready — no agent audio yet")
                        : ui.phoneConnected
                      : phoneStatus === "connecting"
                        ? ui.connecting
                        : phoneStatus === "disconnected"
                          ? ui.disconnected
                          : ui.phoneError}
                  </span>
                </span>
                <span className={styles.campaignName}>{campaignName}</span>
                {agentPhase === "ready" ? (
                  agentPaused ? (
                    <button type="button" className={styles.pauseBtn} onClick={() => void handleResume()}>
                      {shiftHint?.includes("offline") ? "Start shift" : (ui.resume ?? "Resume")}
                    </button>
                  ) : (
                    <select
                      className={styles.pauseSelect}
                      value=""
                      onChange={(e) => {
                        if (e.target.value) void handlePause(e.target.value);
                        e.target.value = "";
                      }}
                      aria-label={ui.onHold}
                    >
                      <option value="">{ui.onHold}</option>
                      {PAUSE_REASON_CODES.map((code) => (
                        <option key={code} value={code}>{pauseReasonLabel(dict, code)}</option>
                      ))}
                    </select>
                  )
                ) : null}
                {agentPaused && pauseReason ? (
                  <span className={styles.pauseBadge}>{pauseReasonLabel(dict, pauseReason)}</span>
                ) : null}
              </div>
            </div>

            {agentPhase === "ready" ? (
              <div className={styles.dialRail} aria-label={ui.deskSubtitle}>
                <div className={`${styles.dialLane} ${styles.dialLaneQueue}`}>
                  <div className={styles.dialLaneHead}>
                    <span className={styles.dialModeTag}>{ui.dialModeQueue}</span>
                    <strong className={styles.manualDialTitle}>{ui.dialNext}</strong>
                    <p className={styles.manualDialHint}>{ui.queueDialHint}</p>
                  </div>
                  <div className={styles.queueLeadCard}>
                    <span className={styles.queueLeadLabel}>{ui.nextInQueue}</span>
                    <strong className={styles.queueLeadName}>{leadDisplayName}</strong>
                    <span className={styles.queueLeadPhone}>{lead.phone}</span>
                  </div>
                  <button
                    type="button"
                    className={`${styles.callButtonPrimary} ${styles.dial} ${styles.queueDialBtn}`}
                    onClick={() => void handleDial()}
                    disabled={
                      (phoneStatus !== "connected" && authMode === "demo") || agentPaused
                    }
                  >
                    <IconPhone className={styles.btnIcon} />
                    <span>{ui.dialNext}</span>
                  </button>
                </div>
                {!agentPaused ? (
                  <div className={styles.dialLaneManualWrap}>
                    <ManualDialPad
                      testId={AGENT_CRITICAL_UI.manualDial}
                      value={manualPhone}
                      disabled={phoneStatus !== "connected" && authMode === "demo"}
                      onChange={(value) => {
                        setManualPhone(value);
                        setLead((prev) => ({ ...prev, phone: value }));
                      }}
                      onDial={() => {
                        void handleManualDial().catch(() => undefined);
                      }}
                      labels={{
                        title: ui.manualDialTitle,
                        mode: ui.dialModeManual,
                        hint: ui.manualDialHint,
                        placeholder: ui.manualDialPlaceholder,
                        dial: ui.manualDialButton,
                        backspace: ui.manualDialBackspace,
                        clear: ui.manualDialClear,
                      }}
                    />
                  </div>
                ) : null}
              </div>
            ) : (
              <div className={`${styles.stickyCallBar}${agentPhase === "on_call" ? ` ${styles.stickyCallBarLive}` : ""}`}>
                {agentPhase === "on_call" ? (
                  <>
                    <span className={`${styles.callStatus} ${styles.connected}`}>{ui.connected}</span>
                    <span className={styles.stickyCallMeta}>{leadDisplayName} · {lead.company ?? ""} · {lead.phone}</span>
                    <span className={styles.callTimer}>{formatDuration(callSeconds)}</span>
                    <div className={styles.callButtonRow}>
                      <button
                        type="button"
                        className={styles.callButtonSecondary}
                        onClick={() => setMuted(!muted)}
                        disabled={authMode === "real" || (callState !== "connected" && callState !== "on_hold")}
                        title={authMode === "real" ? ui.muteSoon : undefined}
                      >
                        {muted ? <IconMicOff className={styles.btnIcon} /> : <IconMic className={styles.btnIcon} />}
                        <span>{muted ? ui.unmute : ui.mute}</span>
                      </button>
                      <button
                        type="button"
                        className={styles.callButtonSecondary}
                        onClick={() => setCallState(callState === "on_hold" ? "connected" : "on_hold")}
                        disabled={authMode === "real" || (callState !== "connected" && callState !== "on_hold")}
                        title={authMode === "real" ? ui.holdSoon : undefined}
                      >
                        {callState === "on_hold" ? <IconPlay className={styles.btnIcon} /> : <IconHold className={styles.btnIcon} />}
                        <span>{callState === "on_hold" ? ui.resume : ui.hold}</span>
                      </button>
                      <button type="button" className={`${styles.callButtonPrimary} ${styles.hangup}`} onClick={handleHangup}>
                        <IconPhoneOff className={styles.btnIcon} />
                        <span>{ui.endCall}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className={`${styles.callStatus} ${styles.on_hold}`}>{ui.phaseWrapup}</span>
                    <span className={styles.callTimer}>{formatDuration(wrapUpSeconds)}</span>
                    <span className={styles.wrapupHint}>{ui.wrapupHint}</span>
                  </>
                )}
              </div>
            )}
          </>
        ) : null}

        {!isAgentRole ? (
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.avatar}>{persona.initials}</div>
            <div>
              <p className={styles.agentName}>{persona.name}</p>
              <p className={styles.campaignName}>{campaignName}</p>
            </div>
          </div>
          <div className={styles.headerRight}>
            <div className={styles.statsRow}>
              {[
                { value: stats.callsToday, label: ui.calls },
                { value: `${stats.talkTimeMinutes}m`, label: ui.talk },
                { value: stats.conversions, label: ui.won },
                { value: stats.callbacksDue, label: ui.callbacks },
              ].map(({ value, label }) => (
                <div key={label} className={styles.statChip}>
                  <span className={styles.statValue}>{value}</span>
                  <span className={styles.statLabel}>{label}</span>
                </div>
              ))}
            </div>
            <button
              type="button"
              className={`${styles.phoneStatus} ${styles[phoneStatus]}`}
              onClick={phoneStatus === "disconnected" ? handleReconnect : undefined}
            >
              <span className={styles.phoneStatusDot} />
              <span>
                {phoneStatus === "connected"
                  ? authMode === "real"
                    ? (ui.trunkReady ?? "Trunk ready — no agent audio yet")
                    : ui.phoneConnected
                  : phoneStatus === "connecting"
                    ? ui.connecting
                    : phoneStatus === "disconnected"
                      ? ui.disconnected
                      : ui.phoneError}
              </span>
            </button>
            <div className={styles.notifWrap}>
              <button
                className={styles.notifBell}
                type="button"
                aria-label={ui.notificationsTitle}
                aria-expanded={showNotif}
                onClick={() => setShowNotif((v) => !v)}
              >
                N
                {stats.callbacksDue > 0 && (
                  <span className={styles.notifBadge}>{stats.callbacksDue}</span>
                )}
              </button>
              {showNotif ? (
                <div className={styles.notifPanel}>
                  <p>{stats.callbacksDue} {ui.callbacksDueFooter}</p>
                  <Link href="/app/callbacks" className={styles.notifLink} onClick={() => setShowNotif(false)}>
                    {ui.viewCallbacks}
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        ) : null}

        <div className={isAgentRole ? styles.grid3 : styles.grid}>
          <div className={isAgentRole ? styles.grid3Main : styles.leftCol}>
            {!isAgentRole ? (
            <CallControls
              callState={callState}
              callSeconds={callSeconds}
              onDial={handleDial}
              onHangup={handleHangup}
              muted={muted}
              onMute={() => setMuted(!muted)}
              onHold={() => setCallState(callState === "on_hold" ? "connected" : "on_hold")}
              onTransfer={() => notify(ui.transferSoon, "info")}
              onDtmf={() => notify(ui.dtmfSoon, "info")}
              mediaUnsupported={authMode === "real"}
              dict={dict}
            />
            ) : null}

            {!isAgentRole ? (
            <SoftphonePanel
              phoneNumber={lead.phone}
              leadName={`${lead.firstName} ${lead.lastName}`.trim()}
              authMode={authMode}
              disabled={phoneStatus !== "connected" && authMode === "demo"}
              sipResult={sipResult}
              labels={{
                ready: ui.ready,
                connecting: ui.connecting,
                ringing: ui.ringing,
                connected: ui.connected,
                onHold: ui.onHold,
                muted: ui.muted,
                ended: ui.ending,
                dial: ui.startCall,
                hangup: ui.endCall,
                mute: ui.mute,
                hold: ui.hold,
                sipReady: ui.sipLive,
                sipSimulated: ui.sipSimulated,
                sipRequired: ui.sipRequired,
                sipConfigError: ui.sipConfigError,
                sipUnauthorized: ui.sipUnauthorized,
                sipTimeout: ui.sipTimeout,
                keypad: ui.keypad,
              }}
            />
            ) : null}

            {authMode === "real" ? (
              <div className={styles.card} data-testid="agent-server-dialer">
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardTitle}>Outbound dialer</h2>
                </div>
                <div className={styles.cardBody}>
                  <Dialer authMode={authMode} destination={lead.phone} />
                </div>
              </div>
            ) : null}

            {authMode === "real" ? (
              <div className={styles.card} data-testid="agent-media-diagnostics">
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardTitle}>Mic / speakers check</h2>
                </div>
                <div className={styles.cardBody}>
                  <p className={styles.wrapupHint}>
                    Browser devices only — SIP talk path is still MEDIA_UNAVAILABLE until the media bridge ships.
                  </p>
                  <MediaDiagnosticsPanel />
                </div>
              </div>
            ) : null}

            <div className={styles.leadCard} data-testid={AGENT_CRITICAL_UI.lead}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{ui.currentLead}</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.leadHeader}>
                  <div>
                    <h3 className={styles.leadName}>
                      {lead.firstName} {lead.lastName}
                    </h3>
                    <p className={styles.leadCompany}>
                      {lead.company}
                      {lead.jobTitle ? ` · ${lead.jobTitle}` : ""}
                    </p>
                  </div>
                </div>
                <div className={styles.leadFields}>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>{ui.phoneLabel}</span>
                    <button type="button" className={styles.phoneClickable} onClick={handleCopyPhone}>
                      {lead.phone}
                      {copied ? ` · ${ui.copied}` : ""}
                    </button>
                  </div>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>{ui.emailLabel}</span>
                    <span className={styles.leadFieldValue}>{lead.email || "—"}</span>
                  </div>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>{ui.lastContactLabel}</span>
                    <span className={styles.leadFieldValue}>
                      {lead.lastContactAt ? formatDate(lead.lastContactAt, locale) : ui.never}
                    </span>
                  </div>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>{ui.attemptsLabel}</span>
                    <span className={styles.leadFieldValue}>{lead.attemptCount} / 3</span>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{isAgentRole ? (ui.leadTimeline ?? ui.callHistory) : ui.callHistory}</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={isAgentRole ? styles.timelineList : styles.callHistoryList}>
                  {callHistory.map((call) => (
                    isAgentRole ? (
                      <div key={call.id} className={styles.timelineItem}>
                        <div className={styles.timelineLabel}>{dispositionLabel(dict, call.disposition)}</div>
                        <div className={styles.timelineMeta}>{formatDate(call.date, locale)} · {formatDuration(call.durationSec)}{call.notes ? ` · ${call.notes}` : ""}</div>
                      </div>
                    ) : (
                    <div key={call.id} className={styles.callRecord}>
                      <div className={styles.callRecordIcon}>C</div>
                      <div className={styles.callRecordMeta}>
                        <div className={styles.callRecordTop}>
                          <span className={styles.callDate}>{formatDate(call.date, locale)}</span>
                          <span className={styles.callDuration}>{formatDuration(call.durationSec)}</span>
                          <span className={styles.callDisposition}>
                            {dispositionLabel(dict, call.disposition)}
                          </span>
                        </div>
                        <p className={styles.callNotes}>{call.notes}</p>
                      </div>
                    </div>
                    )
                  ))}
                </div>
              </div>
            </div>

            {!isAgentRole ? (
            <div className={styles.card} data-testid={AGENT_CRITICAL_UI.script}>
              <div className={styles.cardBody} style={{ padding: 0 }}>
                <ScriptaPanel
                  authMode={authMode}
                  canEdit={canEditScript}
                  usePersonalCopy={usePersonalCopy}
                  campaignId={activeCampaignId}
                  lead={{
                    firstName: lead.firstName,
                    lastName: lead.lastName,
                    company: lead.company,
                  }}
                  agentName={persona.name.split(" ")[0] ?? dict.roles.AGENT}
                  labels={{
                    empty: dict.scriptsPage.emptyState ?? "",
                    adminNotes: dict.scriptsPage.notesLabel ?? "",
                    files: dict.scriptsPage.filesLabel ?? "",
                    save: dict.common.save,
                    saved: dict.scriptsPage.saved ?? dict.common.save,
                    objectionHandlers: ui.objectionHandlers,
                  }}
                />
              </div>
            </div>
            ) : null}

            {!isAgentRole && lead.id ? (
            <div className={styles.card} data-testid="agent-lead-notes">
              <div className={styles.cardBody} style={{ padding: 0 }}>
                <AgentNotes
                  authMode={authMode}
                  leadId={lead.id}
                  labels={{
                    title: ui.notesLabel,
                    personalNotes: ui.personalNotes,
                    scriptNotes: ui.scriptNotes,
                    talkingPoints: ui.talkingPoints,
                    objectionHandlers: ui.objectionHandlers,
                    placeholderPersonal: ui.placeholderPersonal,
                    placeholderScript: ui.placeholderScript,
                    placeholderTalking: ui.placeholderTalking,
                    placeholderObjection: ui.placeholderObjection,
                    save: dict.common.save,
                    saved: "Saved",
                    saving: dict.common.saving,
                    empty: "No lead notes yet.",
                    loadError: "Could not load notes from API.",
                    saveError: "Could not save note.",
                    history: "Lead notes",
                    draftHint: "Demo pad — stored on this device only.",
                    apiHint: "Notes are saved to this lead in the database.",
                  }}
                  {...(currentCallId ? { callId: currentCallId } : {})}
                />
              </div>
            </div>
            ) : null}

            {!isAgentRole ? (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{ui.nextInQueue}</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.nextLead}>
                  <div className={styles.nextLeadIcon} aria-hidden="true">›</div>
                  <div className={styles.nextLeadInfo}>
                    <span className={styles.nextLeadName}>
                      {NEXT_LEAD.firstName} {NEXT_LEAD.lastName}
                    </span>
                    <span className={styles.nextLeadCompany}>{NEXT_LEAD.company}</span>
                    <span className={styles.nextLeadPhone}>{NEXT_LEAD.phone}</span>
                  </div>
                </div>
              </div>
            </div>
            ) : null}
          </div>

          {isAgentRole ? (
            <div className={styles.grid3Center}>
              <div className={styles.stilolapsCard} data-testid={AGENT_CRITICAL_UI.script}>
                <ScriptaPanel
                  authMode={authMode}
                  canEdit={canEditScript}
                  usePersonalCopy={usePersonalCopy}
                  notepadMode={usePersonalCopy}
                  campaignId={activeCampaignId}
                  lead={{
                    firstName: lead.firstName,
                    lastName: lead.lastName,
                    company: lead.company,
                  }}
                  agentName={persona.name.split(" ")[0] ?? dict.roles.AGENT}
                  labels={{
                    empty: dict.scriptsPage.emptyState ?? "",
                    adminNotes: dict.scriptsPage.notesLabel ?? "",
                    files: dict.scriptsPage.filesLabel ?? "",
                    save: dict.common.save,
                    saved: dict.scriptsPage.saved ?? dict.common.save,
                    objectionHandlers: ui.objectionHandlers,
                    brand: ui.stilolapsBrand,
                    edit: ui.stilolapsEdit,
                    editHint: ui.stilolapsHint,
                  }}
                />
              </div>
              {agentPhase !== "ready" ? (
              <SoftphonePanel
                phoneNumber={lead.phone}
                leadName={leadDisplayName}
                authMode={authMode}
                numberEditable={false}
                showIdleDial={false}
                onDialIntent={() => handleManualDial(lead.phone, { skipLocalSim: true })}
                onCallStart={() => {
                  if (callState === "idle") setCallState("dialing");
                }}
                onCallEnd={() => {
                  const callId = currentCallIdRef.current;
                  if (!callAnsweredRef.current && callId) {
                    void autoWrapUnanswered(callId, "no_answer");
                    return;
                  }
                  setCallState("ending");
                  window.setTimeout(() => {
                    setCallState("idle");
                    setShowDisposition(true);
                  }, 400);
                }}
                disabled={phoneStatus !== "connected" && authMode === "demo"}
                sipResult={sipResult}
                labels={{
                  ready: ui.ready,
                  connecting: ui.connecting,
                  ringing: ui.ringing,
                  connected: ui.connected,
                  onHold: ui.onHold,
                  muted: ui.muted,
                  ended: ui.ending,
                  dial: ui.manualDialButton,
                  hangup: ui.endCall,
                  mute: ui.mute,
                  hold: ui.hold,
                  sipReady: ui.sipLive,
                  sipSimulated: ui.sipSimulated,
                  sipRequired: ui.sipRequired,
                sipConfigError: ui.sipConfigError,
                sipUnauthorized: ui.sipUnauthorized,
                sipTimeout: ui.sipTimeout,
                keypad: ui.keypad,
                numberLabel: ui.phoneLabel,
                }}
              />
              ) : null}
              {lead.id ? (
                <div className={styles.card} data-testid="agent-lead-notes">
                  <div className={styles.cardBody} style={{ padding: 0 }}>
                    <AgentNotes
                      authMode={authMode}
                      leadId={lead.id}
                      labels={{
                        title: ui.notesLabel,
                        personalNotes: ui.personalNotes,
                        scriptNotes: ui.scriptNotes,
                        talkingPoints: ui.talkingPoints,
                        objectionHandlers: ui.objectionHandlers,
                        placeholderPersonal: ui.placeholderPersonal,
                        placeholderScript: ui.placeholderScript,
                        placeholderTalking: ui.placeholderTalking,
                        placeholderObjection: ui.placeholderObjection,
                        save: dict.common.save,
                        saved: "Saved",
                        saving: dict.common.saving,
                        empty: "No lead notes yet.",
                        loadError: "Could not load notes from API.",
                        saveError: "Could not save note.",
                        history: "Lead notes",
                        draftHint: "Demo pad — stored on this device only.",
                        apiHint: "Notes are saved to this lead in the database.",
                      }}
                      {...(currentCallId ? { callId: currentCallId } : {})}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className={isAgentRole ? styles.grid3Side : styles.rightCol}>
            {(showDisposition || isAgentRole) && (
              <div data-testid={AGENT_CRITICAL_UI.disposition}>
              <DispositionPanel
                dict={dict}
                locked={isAgentRole && !showDisposition}
                onSave={handleSaveDisposition}
                onCancel={() => {
                  setShowDisposition(false);
                  setCallSeconds(0);
                }}
              />
              </div>
            )}
            {isAgentRole ? (
              <div className={`${styles.card} ${styles.cardBody} ${styles.shortcutsCard}`}>
                <strong>{ui.shortcutsTitle}</strong>
                <ul className={styles.shortcutsList}>
                  <li><kbd>1</kbd>–<kbd>5</kbd> {ui.shortcutDispo}</li>
                  <li><kbd>Enter</kbd> {ui.shortcutSave}</li>
                  <li><kbd>N</kbd> {ui.shortcutDial}</li>
                  <li><kbd>M</kbd> {ui.manualDialTitle}</li>
                </ul>
              </div>
            ) : null}
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{ui.myStatsToday}</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.statsGrid}>
                  {[
                    { label: ui.callsMade, value: stats.callsToday },
                    { label: ui.talkTime, value: `${stats.talkTimeMinutes} min` },
                    { label: ui.conversions, value: stats.conversions },
                    {
                      label: ui.convRate,
                      value: `${stats.callsToday > 0 ? Math.round((stats.conversions / stats.callsToday) * 100) : 0}%`,
                    },
                    { label: ui.callbacksDue, value: stats.callbacksDue },
                    { label: ui.leadsAssigned, value: stats.leadsAssigned ?? 0 },
                  ].map(({ label, value }) => (
                    <div key={label} className={styles.statsGridItem}>
                      <span className={styles.statsGridLabel}>{label}</span>
                      <span className={styles.statsGridValue}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <footer className={styles.bottomBar}>
          <div className={styles.bottomStats}>
            <span className={styles.bottomStat}>
              <strong>{stats.callsToday}</strong> {ui.callsTodayFooter}
            </span>
            <span className={styles.bottomStat}>
              <strong>{stats.talkTimeMinutes}m</strong> {ui.talkTimeFooter}
            </span>
            <span className={styles.bottomStat}>
              <strong>{stats.callbacksDue}</strong> {ui.callbacksDueFooter}
            </span>
          </div>
          <div className={styles.bottomLinks}>
            {can(role, "agent.callbacks.own") || can(role, "tenant.leads.manage") ? (
              <Link href="/app/callbacks" className={styles.quickLink}>
                {ui.quickCallbacks} ({stats.callbacksDue})
              </Link>
            ) : null}
            <Link href="/app/leads" className={styles.quickLink}>
              {ui.myLeads}
            </Link>
            {(can(role, "tenant.campaigns.manage") || role === "AGENT") && (
              <Link href="/app/campaigns" className={styles.quickLink}>
                {dict.nav.campaigns}
              </Link>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
