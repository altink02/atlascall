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
  CURRENT_LEAD,
  CALL_HISTORY,
  NEXT_LEAD,
  CURRENT_CAMPAIGN,
  type CurrentLead,
} from "@/demo/agent-data";
import { ScriptaPanel } from "@/components/scripta/scripta-panel";
import { SoftphonePanel } from "@/components/softphone/softphone-panel";
import { demoPersonaForRole } from "@/lib/demo-persona";
import type { AuthMode } from "@/auth/session-config";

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
            {primaryLabel}
          </button>
          <div className={styles.callButtonRow}>
            {[
              { label: muted ? ui.unmute : ui.mute, icon: "◉", active: muted, action: onMute, disabled: !isOnCall },
              {
                label: callState === "on_hold" ? ui.resume : ui.hold,
                icon: "⏸",
                active: callState === "on_hold",
                action: onHold,
                disabled: callState !== "connected" && callState !== "on_hold",
              },
              { label: ui.transfer, icon: "↗", active: false, action: onTransfer, disabled: callState !== "connected" },
              { label: ui.dtmf, icon: "#", active: false, action: onDtmf, disabled: callState !== "connected" },
            ].map(({ label, icon, active, action, disabled }) => (
              <button
                key={label}
                className={`${styles.callButtonSecondary}${active ? " " + styles.active : ""}`}
                onClick={action}
                type="button"
                disabled={disabled}
              >
                <span className={styles.callButtonIcon}>{icon}</span>
                <span>{label}</span>
              </button>
            ))}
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
}: {
  dict: Dictionary;
  onSave: (disposition: string, callbackDate?: string, notes?: string, callbackIn?: string) => void;
  onCancel: () => void;
}) {
  const ui = dict.agentUi;
  const [disposition, setDisposition] = useState("");
  const [callbackDate, setCallbackDate] = useState("");
  const [callbackTime, setCallbackTime] = useState("");
  const [callbackIn, setCallbackIn] = useState<string>("");
  const [notes, setNotes] = useState("");

  return (
    <div className={styles.dispositionPanel}>
      <div className={styles.cardBody}>
        <h3 className={styles.dispositionTitle}>{ui.saveDisposition}</h3>
        <div className={styles.dispositionForm}>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>{ui.resultLabel} *</label>
            <select
              className={styles.fieldSelect}
              value={disposition}
              onChange={(e) => setDisposition(e.target.value)}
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
            disabled={!disposition}
            type="button"
          >
            {ui.saveDisposition}
          </button>
          <button className={styles.saveButtonSecondary} onClick={onCancel} type="button">
            {dict.common.cancel}
          </button>
        </div>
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

  const [lead, setLead] = useState<CurrentLead>(CURRENT_LEAD);
  const [callHistory, setCallHistory] = useState<CallHistoryItem[]>(CALL_HISTORY);
  const [stats, setStats] = useState(AGENT_STATS);
  const [campaignName, setCampaignName] = useState(CURRENT_CAMPAIGN.name);

  const [callState, setCallState] = useState<CallState>("idle");
  const [phoneStatus, setPhoneStatus] = useState<PhoneStatus>("connected");
  const [muted, setMuted] = useState(false);
  const [showDisposition, setShowDisposition] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  const [showNotif, setShowNotif] = useState(false);
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
    })();
  }, [authMode, searchParams]);

  useEffect(() => {
    if (authMode !== "real" || !lead.id) return;
    void (async () => {
      const res = await fetch(`/api/proxy/leads/${lead.id}/history`);
      if (!res.ok) return;
      const json = await res.json();
      const calls = (json.data?.calls ?? []) as Array<Record<string, unknown>>;
      setCallHistory(
        calls.map((c) => ({
          id: String(c.id),
          date: String(c.startedAt ?? c.answeredAt ?? new Date().toISOString()),
          durationSec: Number(c.durationSec ?? 0),
          disposition: String(c.disposition ?? c.status ?? "no_answer"),
          notes: String(c.notes ?? ""),
        })),
      );
    })();
  }, [authMode, lead.id]);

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

  const handleDial = async () => {
    if (phoneStatus !== "connected") return;
    if (role === "SUPERVISOR" && authMode === "demo") {
      notify(ui.supervisorBanner, "info");
    }

    if (authMode === "real" && activeCampaignId) {
      setCallState("dialing");
      setPhoneStatus("connecting");
      const res = await fetch("/api/proxy/dialer/dial", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ campaignId: activeCampaignId }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        notify(json?.error?.message ?? ui.phoneError, "error");
        setCallState("idle");
        setPhoneStatus("connected");
        return;
      }
      const data = json.data;
      if (data?.blocked) {
        notify(data.reasons?.join(", ") ?? "Blocked", "error");
        setCallState("idle");
        setPhoneStatus("connected");
        return;
      }
      setCurrentCallId(data?.call?.id ?? null);
      if (data?.lead) setLead(mapApiLead(data.lead));
      setPhoneStatus("connected");
      setCallState(data?.call?.status === "answered" ? "connected" : "ringing");
      if (data?.call?.status !== "answered") {
        window.setTimeout(() => setCallState("connected"), 2000);
      }
      return;
    }

    setCallState("dialing");
    setPhoneStatus("connecting");
    window.setTimeout(() => {
      setPhoneStatus("connected");
      setCallState("ringing");
      window.setTimeout(() => setCallState("connected"), 3000);
    }, 1500);
  };

  const handleHangup = () => {
    const isActive =
      callState === "connected" || callState === "ringing" || callState === "dialing";
    if (isActive) {
      setCallState("ending");
      window.setTimeout(() => {
        setCallState("idle");
        setShowDisposition(true);
      }, 800);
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
      await fetch("/api/proxy/dialer/wrap-up", {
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
      setCurrentCallId(null);
    }
    setShowDisposition(false);
    setCallSeconds(0);
    setCallState("idle");
    notify(
      disposition === "callback" && callbackDate ? ui.callbackScheduled : ui.dispositionSaved,
      "success",
    );
  };

  const handleCopyPhone = () => {
    void navigator.clipboard.writeText(lead.phone);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleReconnect = () => {
    setPhoneStatus("connecting");
    window.setTimeout(() => setPhoneStatus("connected"), 2000);
  };

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{dict.nav.agentDesktop}</p>
          <h1 className={shared.heroTitle}>
            {persona.name} · {dict.roles[role]}
          </h1>
          <p className={shared.heroLead}>{campaignName}</p>
        </div>
        <div className={shared.heroActions}>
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

      <div className={styles.workspace}>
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
                  ? ui.phoneConnected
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
                🔔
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

        <div className={styles.grid}>
          <div className={styles.leftCol}>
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
              dict={dict}
            />

            <SoftphonePanel
              phoneNumber={lead.phone}
              leadName={`${lead.firstName} ${lead.lastName}`.trim()}
              disabled={phoneStatus !== "connected" && authMode === "demo"}
              labels={{
                ready: ui.ready,
                connecting: ui.connecting,
                ringing: ui.ringing,
                connected: ui.connected,
                onHold: ui.onHold,
                muted: ui.unmute,
                ended: ui.ending,
                dial: ui.startCall,
                hangup: ui.endCall,
                mute: ui.mute,
                hold: ui.hold,
                sipReady: ui.sipLive ?? "SIP ready",
                sipSimulated: ui.sipSimulated ?? "Simulated (add SIP_* env)",
              }}
            />

            <div className={styles.leadCard}>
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
                <h2 className={styles.cardTitle}>{ui.callHistory}</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.callHistoryList}>
                  {callHistory.map((call) => (
                    <div key={call.id} className={styles.callRecord}>
                      <div className={styles.callRecordIcon}>☎</div>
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
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardBody} style={{ padding: 0 }}>
                <ScriptaPanel
                  authMode={authMode}
                  canEdit={canEditScript}
                  usePersonalCopy={usePersonalCopy}
                  lead={{
                    firstName: lead.firstName,
                    lastName: lead.lastName,
                    company: lead.company,
                  }}
                  agentName={persona.name.split(" ")[0] ?? "Agent"}
                  labels={{
                    empty: dict.scriptsPage?.emptyState ?? "No Scripta published.",
                    adminNotes: dict.scriptsPage?.notesLabel ?? "Admin notes",
                    files: dict.scriptsPage?.filesLabel ?? "Files",
                    save: dict.common.save,
                    saved: dict.scriptsPage?.saved ?? "Saved",
                    objectionHandlers: ui.objectionHandlers,
                  }}
                />
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{ui.nextInQueue}</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.nextLead}>
                  <div className={styles.nextLeadIcon}>→</div>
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
          </div>

          <div className={styles.rightCol}>
            {showDisposition && (
              <DispositionPanel
                dict={dict}
                onSave={handleSaveDisposition}
                onCancel={() => {
                  setShowDisposition(false);
                  setCallSeconds(0);
                }}
              />
            )}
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
