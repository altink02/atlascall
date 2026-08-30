"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import styles from "./agent.module.css";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import type { RoleCode } from "@atlascall/rbac";
import {
  AGENT_STATS,
  CURRENT_LEAD,
  CALL_HISTORY,
  NEXT_LEAD,
  DISPOSITION_OPTIONS,
  CURRENT_CAMPAIGN,
} from "@/demo/agent-data";
import { ScriptaPanel } from "@/components/scripta/scripta-panel";
import type { AuthMode } from "@/auth/session-config";

type CallState = "idle" | "dialing" | "ringing" | "connected" | "on_hold" | "ending";
type PhoneStatus = "disconnected" | "connecting" | "connected" | "error";

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function formatDate(iso: string, locale: Locale): string {
  const d = new Date(iso);
  const tag = locale === "sq" ? "sq-AL" : locale === "fr" ? "fr-FR" : "en-GB";
  return d.toLocaleDateString(tag, {
    day: "2-digit", month: "2-digit", year: "2-digit",
    hour: "2-digit", minute: "2-digit",
  });
}

function CallControls({
  callState,
  callSeconds,
  onDial,
  onHangup,
  muted,
  onMute,
  onHold,
  dict,
}: {
  callState: CallState;
  callSeconds: number;
  onDial: () => void;
  onHangup: () => void;
  muted: boolean;
  onMute: () => void;
  onHold: () => void;
  dict: Dictionary;
}) {
  const ui = dict.agentUi;
  const statusText =
    callState === "idle" ? ui.ready :
    callState === "dialing" ? ui.dialing :
    callState === "ringing" ? ui.ringing :
    callState === "connected" ? ui.connected :
    callState === "on_hold" ? ui.onHold : ui.ending;

  const primaryLabel =
    callState === "idle" ? ui.startCall :
    callState === "dialing" || callState === "ringing" ? ui.cancel :
    ui.endCall;
  const isOnCall = callState === "connected" || callState === "ringing" || callState === "dialing";

  return (
    <div className={styles.callControls}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>Call Controls</h2>
        {(callState === "connected" || callState === "on_hold") && (
          <span className={styles.callTimer}>{formatDuration(callSeconds)}</span>
        )}
      </div>
      <div className={styles.cardBody}>
        <div className={styles.callStatusBar}>
          <span className={`${styles.callStatus} ${styles[callState]}`}>
            {statusText}
          </span>
        </div>
        <div className={styles.callButtons}>
          <button
            className={`${styles.callButtonPrimary} ${callState === "idle" ? styles.dial : styles.hangup}`}
            onClick={isOnCall ? onHangup : onDial}
            type="button"
          >
            {primaryLabel}
          </button>
          <div className={styles.callButtonRow}>
            {[
              { label: muted ? ui.unmute : ui.mute, icon: "◉", active: muted, action: onMute },
              { label: callState === "on_hold" ? ui.resume : ui.hold, icon: "⏸", active: callState === "on_hold", action: onHold },
              { label: ui.transfer, icon: "↗", active: false, action: () => alert("Transfer: Enter number or select agent") },
              { label: ui.dtmf, icon: "#", active: false, action: () => alert("DTMF pad") },
            ].map(({ label, icon, active, action }) => (
              <button
                key={label}
                className={`${styles.callButtonSecondary}${active ? " " + styles.active : ""}`}
                onClick={action}
                type="button"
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
  onSave,
  onCancel,
}: {
  onSave: (disposition: string, callbackDate?: string, notes?: string) => void;
  onCancel: () => void;
}) {
  const [disposition, setDisposition] = useState("");
  const [callbackDate, setCallbackDate] = useState("");
  const [callbackTime, setCallbackTime] = useState("");
  const [notes, setNotes] = useState("");

  return (
    <div className={styles.dispositionPanel}>
      <div className={styles.cardBody}>
        <h3 className={styles.dispositionTitle}>Save Disposition</h3>
        <div className={styles.dispositionForm}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Result *</label>
          <select
            className={styles.fieldSelect}
            value={disposition}
            onChange={(e) => setDisposition(e.target.value)}
          >
            <option value="">— Select result —</option>
            {DISPOSITION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        {disposition === "callback" && (
          <div className={styles.callbackFields}>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>Date</label>
              <input type="date" className={styles.fieldInput}
                value={callbackDate} onChange={(e) => setCallbackDate(e.target.value)} />
            </div>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>Time</label>
              <input type="time" className={styles.fieldInput}
                value={callbackTime} onChange={(e) => setCallbackTime(e.target.value)} />
            </div>
          </div>
        )}
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Notes</label>
          <textarea
            className={styles.noteTextarea}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What was discussed..."
            rows={3}
          />
        </div>
        <button
          className={styles.saveButton}
          onClick={() => onSave(disposition, callbackDate ? `${callbackDate}T${callbackTime || "09:00"}` : undefined, notes)}
          disabled={!disposition}
          type="button"
        >
          Save Disposition
        </button>
        <button
          className={styles.saveButtonSecondary}
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
        </div>
      </div>
    </div>
  );
}

type Props = {
  locale: Locale;
  dict: Dictionary;
  role: RoleCode;
  authMode: AuthMode;
};

export function AgentClient({ locale, dict, role, authMode }: Props) {
  const ui = dict.agentUi;
  const lead = CURRENT_LEAD;

  const [callState, setCallState] = useState<CallState>("idle");
  const [phoneStatus, setPhoneStatus] = useState<PhoneStatus>("connected");
  const [muted, setMuted] = useState(false);
  const [showDisposition, setShowDisposition] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (callState === "connected") {
      timerRef.current = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      if (callState === "idle") setCallSeconds(0);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [callState]);

  const handleDial = () => {
    if (phoneStatus !== "connected") return;
    setCallState("dialing");
    setPhoneStatus("connecting");
    setTimeout(() => {
      setPhoneStatus("connected");
      setCallState("ringing");
      setTimeout(() => setCallState("connected"), 3000);
    }, 1500);
  };

  const handleHangup = () => {
    const isActive = callState === "connected" || callState === "ringing" || callState === "dialing";
    if (isActive) {
      setCallState("ending");
      setTimeout(() => {
        setCallState("idle");
        setShowDisposition(true);
      }, 800);
    } else {
      setCallState("idle");
    }
  };

  const handleSaveDisposition = (disposition: string, callbackDate?: string, notes?: string) => {
    console.log("Disposition:", { disposition, callbackDate, notes });
    setShowDisposition(false);
    setCallSeconds(0);
  };

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(lead.phone);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleReconnect = () => {
    setPhoneStatus("connecting");
    setTimeout(() => setPhoneStatus("connected"), 2000);
  };

  return (
    <div className={styles.workspace}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.avatar}>MA</div>
            <div>
              <p className={styles.agentName}>Marie Agent</p>
              <p className={styles.campaignName}>{CURRENT_CAMPAIGN.name}</p>
            </div>
          </div>
          <div className={styles.headerRight}>
            <div className={styles.statsRow}>
              {[
                { value: AGENT_STATS.callsToday, label: ui.calls },
                { value: `${AGENT_STATS.talkTimeMinutes}m`, label: ui.talk },
                { value: AGENT_STATS.conversions, label: ui.won },
                { value: AGENT_STATS.callbacksDue, label: ui.callbacks },
              ].map(({ value, label }) => (
                <div key={label} className={styles.statChip}>
                  <span className={styles.statValue}>{value}</span>
                  <span className={styles.statLabel}>{label}</span>
                </div>
              ))}
            </div>
            <div
              className={`${styles.phoneStatus} ${styles[phoneStatus]}`}
              onClick={phoneStatus === "disconnected" ? handleReconnect : undefined}
              role={phoneStatus === "disconnected" ? "button" : undefined}
            >
              <span className={styles.phoneStatusDot} />
              <span>
                {phoneStatus === "connected" ? ui.phoneConnected :
                 phoneStatus === "connecting" ? ui.connecting :
                 phoneStatus === "disconnected" ? ui.disconnected : ui.phoneError}
              </span>
            </div>
            <button className={styles.notifBell} type="button" aria-label="Notifications">
              🔔
              {AGENT_STATS.callbacksDue > 0 && (
                <span className={styles.notifBadge}>{AGENT_STATS.callbacksDue}</span>
              )}
            </button>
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
              dict={dict}
            />

            <div className={styles.leadCard}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>Current Lead</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.leadHeader}>
                  <div>
                    <h3 className={styles.leadName}>{lead.firstName} {lead.lastName}</h3>
                    <p className={styles.leadCompany}>
                      {lead.company}{lead.jobTitle ? ` · ${lead.jobTitle}` : ""}
                    </p>
                  </div>
                  <div className={styles.badgeRow}>
                    <span className={`${styles.badge} ${styles[`priority_${lead.priority}`]}`}>
                      {lead.priority}
                    </span>
                    <span className={`${styles.badge} ${styles[`status_${lead.status}`]}`}>
                      {lead.status}
                    </span>
                    <span className={`${styles.badge} ${styles[`consent_${lead.consentStatus}`]}`}>
                      {lead.consentStatus}
                    </span>
                  </div>
                </div>
                <div className={styles.leadFields}>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>Phone</span>
                    <span className={`${styles.leadFieldValue} ${styles.phoneClickable}`} onClick={handleCopyPhone}>
                      {lead.phone}{copied ? " · copied" : ""}
                    </span>
                  </div>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>Email</span>
                    <span className={styles.leadFieldValue}>{lead.email || "—"}</span>
                  </div>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>Last Contact</span>
                    <span className={styles.leadFieldValue}>
                      {lead.lastContactAt ? formatDate(lead.lastContactAt, locale) : ui.never}
                    </span>
                  </div>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>Attempts</span>
                    <span className={styles.leadFieldValue}>{lead.attemptCount} / 3</span>
                  </div>
                  {lead.companyAddress && (
                    <div className={styles.leadField} style={{ gridColumn: "1 / -1" }}>
                      <span className={styles.leadFieldLabel}>Address</span>
                      <span className={styles.leadFieldValue}>{lead.companyAddress}</span>
                    </div>
                  )}
                  {lead.tags.length > 0 && (
                    <div className={styles.leadField} style={{ gridColumn: "1 / -1" }}>
                      <span className={styles.leadFieldLabel}>Tags</span>
                      <div className={styles.badgeRow}>
                        {lead.tags.map((tag: string) => (
                          <span key={tag} className={styles.badge}>{tag}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>Call History</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.callHistoryList}>
                  {CALL_HISTORY.map((call) => (
                    <div key={call.id} className={styles.callRecord}>
                      <div className={styles.callRecordIcon}>☎</div>
                      <div className={styles.callRecordMeta}>
                        <div className={styles.callRecordTop}>
                          <span className={styles.callDate}>{formatDate(call.date, locale)}</span>
                          <span className={styles.callDuration}>{formatDuration(call.durationSec)}</span>
                          <span className={styles.callDisposition}>{call.disposition}</span>
                        </div>
                        <p className={styles.callNotes}>{call.notes}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>Scripta</h2>
              </div>
              <div className={styles.cardBody} style={{ padding: 0 }}>
                <ScriptaPanel
                  authMode={authMode}
                  lead={{
                    firstName: lead.firstName,
                    lastName: lead.lastName,
                    company: lead.company,
                  }}
                  agentName="Marie"
                />
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>Next in Queue</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.nextLead}>
                  <div className={styles.nextLeadIcon}>→</div>
                  <div className={styles.nextLeadInfo}>
                    <span className={styles.nextLeadName}>{NEXT_LEAD.firstName} {NEXT_LEAD.lastName}</span>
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
                onSave={handleSaveDisposition}
                onCancel={() => { setShowDisposition(false); setCallSeconds(0); }}
              />
            )}
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>My Stats Today</h2>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.statsGrid}>
                  {[
                    { label: "Calls Made", value: AGENT_STATS.callsToday },
                    { label: "Talk Time", value: `${AGENT_STATS.talkTimeMinutes} min` },
                    { label: "Conversions", value: AGENT_STATS.conversions },
                    { label: "Conv. Rate", value: `${AGENT_STATS.callsToday > 0 ? Math.round(AGENT_STATS.conversions / AGENT_STATS.callsToday * 100) : 0}%` },
                    { label: "Callbacks Due", value: AGENT_STATS.callbacksDue },
                    { label: "Leads Assigned", value: AGENT_STATS.leadsAssigned },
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
            <span className={styles.bottomStat}><strong>{AGENT_STATS.callsToday}</strong> calls today</span>
            <span className={styles.bottomStat}><strong>{AGENT_STATS.talkTimeMinutes}m</strong> talk time</span>
            <span className={styles.bottomStat}><strong>{AGENT_STATS.callbacksDue}</strong> callbacks due</span>
          </div>
          <div className={styles.bottomLinks}>
            <Link href="/app/callbacks" className={styles.quickLink}>{ui.quickCallbacks} ({AGENT_STATS.callbacksDue})</Link>
            <Link href="/app/leads" className={styles.quickLink}>{ui.myLeads}</Link>
            <Link href="/app/campaigns" className={styles.quickLink}>{dict.nav.campaigns}</Link>
          </div>
        </footer>
      </div>
  );
}
