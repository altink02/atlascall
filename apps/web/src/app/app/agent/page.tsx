"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import styles from "./agent.module.css";
import {
  AGENT_STATS,
  CURRENT_LEAD,
  CAMPAIGN_SCRIPT,
  CALL_HISTORY,
  NEXT_LEAD,
  DISPOSITION_OPTIONS,
  CURRENT_CAMPAIGN,
  type CurrentLead,
  type CallRecord,
  type ScriptSection,
} from "@/demo/agent-data";

type CallState =
  | "idle"
  | "dialing"
  | "ringing"
  | "connected"
  | "on_hold"
  | "ending";

type PhoneStatus = "disconnected" | "connecting" | "connected" | "error";

const STORAGE_KEY = `atlascall-notes-${CURRENT_LEAD.id}`;

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function replaceVariables(text: string, lead: CurrentLead): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    const map: Record<string, string> = {
      first_name: lead.firstName,
      last_name: lead.lastName,
      company: lead.company || "votre entreprise",
      agent_name: "Marie",
      product_name: "AtlasCall",
    };
    return map[key] ?? `{{${key}}}`;
  });
}

function ScriptSectionComponent({
  section,
  lead,
  defaultOpen = false,
}: {
  section: ScriptSection;
  lead: CurrentLead;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={styles.scriptSection}>
      <button
        className={styles.scriptSectionHeader}
        onClick={() => setOpen(!open)}
        type="button"
      >
        <span>{section.title}</span>
        <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
          {open ? "▲" : "▼"}
        </span>
      </button>
      {open && (
        <div className={styles.scriptSectionBody}>
          {replaceVariables(section.content, lead).split("\n").map((line, i) => (
            <p key={i} style={{ margin: "0 0 0.5rem" }}>
              {line.startsWith("-") || line.startsWith("✓") ? (
                <>{line}</>
              ) : (
                line
              )}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function CallControls({
  callState,
  onDial,
  onHangup,
  muted,
  onMute,
  onHold,
  onTransfer,
  onDtmf,
}: {
  callState: CallState;
  onDial: () => void;
  onHangup: () => void;
  muted: boolean;
  onMute: () => void;
  onHold: () => void;
  onTransfer: () => void;
  onDtmf: () => void;
}) {
  return (
    <div className={styles.callControls}>
      <div className={styles.callStatusBar}>
        <span className={`${styles.callStatus} ${styles[callState]}`}>
          {callState === "idle"
            ? "Ready"
            : callState === "dialing"
            ? "Dialing..."
            : callState === "ringing"
            ? "Ringing"
            : callState === "connected"
            ? "Connected"
            : callState === "on_hold"
            ? "On Hold"
            : "Ending"}
        </span>
        {callState === "connected" && (
          <span className={styles.callTimer}>00:00</span>
        )}
      </div>
      <div className={styles.callButtons}>
        <button
          className={`${styles.callButtonPrimary} ${
            callState === "idle" ? styles.dial : styles.hangup
          }`}
          onClick={callState === "idle" ? onDial : onHangup}
          type="button"
        >
          {callState === "idle"
            ? "📞  DIAL"
            : callState === "dialing" || callState === "ringing"
            ? "↩  CANCEL"
            : "📴  HANG UP"}
        </button>
        {callState === "idle" && (
          <div className={styles.callButtonRow}>
            {[
              { label: "Mute", icon: muted ? "🔇" : "🔈", action: onMute, active: muted },
              { label: "Hold", icon: "⏸", action: onHold, active: false },
              { label: "Transfer", icon: "↗", action: onTransfer, active: false },
              { label: "DTMF", icon: "#", action: onDtmf, active: false },
            ].map(({ label, icon, action, active }) => (
              <button
                key={label}
                className={`${styles.callButtonSecondary} ${active ? styles.active : ""}`}
                onClick={action}
                type="button"
              >
                <span>{icon}</span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
        {callState === "connected" && (
          <div className={styles.callButtonRow}>
            {[
              { label: muted ? "Unmute" : "Mute", icon: muted ? "🔇" : "🔈", action: onMute, active: muted },
              { label: callState === "on_hold" ? "Resume" : "Hold", icon: "⏸", action: onHold, active: callState === "on_hold" },
              { label: "Transfer", icon: "↗", action: onTransfer, active: false },
              { label: "DTMF", icon: "#", action: onDtmf, active: false },
            ].map(({ label, icon, action, active }) => (
              <button
                key={label}
                className={`${styles.callButtonSecondary} ${active ? styles.active : ""}`}
                onClick={action}
                type="button"
              >
                <span>{icon}</span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function NotesPanel({ leadId }: { leadId: string }) {
  const [scriptNotes, setScriptNotes] = useState("");
  const [talkingPoints, setTalkingPoints] = useState("");
  const [objectionHandlers, setObjectionHandlers] = useState("");
  const [personalNotes, setPersonalNotes] = useState("");
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  // Load from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(`atlascall-notes-${leadId}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        setScriptNotes(parsed.scriptNotes || "");
        setTalkingPoints(parsed.talkingPoints || "");
        setObjectionHandlers(parsed.objectionHandlers || "");
        setPersonalNotes(parsed.personalNotes || "");
        if (parsed.savedAt) setSavedAt(new Date(parsed.savedAt));
      }
    } catch { /* ignore */ }
  }, [leadId]);

  // Auto-save to localStorage
  const saveNotes = useCallback(() => {
    const data = { scriptNotes, talkingPoints, objectionHandlers, personalNotes, savedAt: new Date().toISOString() };
    localStorage.setItem(`atlascall-notes-${leadId}`, JSON.stringify(data));
    setSavedAt(new Date());
  }, [leadId, scriptNotes, talkingPoints, objectionHandlers, personalNotes]);

  useEffect(() => {
    const timer = setTimeout(saveNotes, 1000);
    return () => clearTimeout(timer);
  }, [scriptNotes, talkingPoints, objectionHandlers, personalNotes, saveNotes]);

  return (
    <div className={styles.notesPanel}>
      <div className={styles.notesHeader}>
        <span className={styles.notesTitle}>
          📝 Call Notes
        </span>
        {savedAt && (
          <span className={styles.notesSaved}>
            <span className={styles.notesSavedIcon}>✓</span>
            Saved {savedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
          </span>
        )}
      </div>
      <div className={styles.notesBody}>
        {[
          { label: "Script Notes", value: scriptNotes, setter: setScriptNotes, placeholder: "What to say — key phrases, talking points for this lead..." },
          { label: "Talking Points", value: talkingPoints, setter: setTalkingPoints, placeholder: "Questions to ask, key benefits to mention..." },
          { label: "Objection Handlers", value: objectionHandlers, setter: setObjectionHandlers, placeholder: "Pre-planned responses to common objections..." },
          { label: "Personal Notes", value: personalNotes, setter: setPersonalNotes, placeholder: "Anything else about this call or lead..." },
        ].map(({ label, value, setter, placeholder }) => (
          <div key={label} className={styles.notesSection}>
            <label className={styles.notesSectionLabel}>{label}</label>
            <textarea
              className={styles.notesTextarea}
              value={value}
              onChange={(e) => setter(e.target.value)}
              placeholder={placeholder}
              rows={3}
            />
            {value.length > 0 && (
              <span className={styles.notesCharCount}>{value.length} chars</span>
            )}
          </div>
        ))}

        {/* Past call notes */}
        {CALL_HISTORY.filter((c) => c.notes).length > 0 && (
          <div className={styles.pastNotes}>
            <p className={styles.pastNotesTitle}>Past Call Notes</p>
            {CALL_HISTORY.filter((c) => c.notes).map((call) => (
              <div key={call.id} className={styles.pastNote}>
                <p className={styles.pastNoteDate}>
                  {formatDate(call.date)} · {call.agentName} · {formatDuration(call.durationSec)}
                </p>
                <p className={styles.pastNoteText}>{call.notes}</p>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className={styles.notesFooter}>
        <span className={styles.notesInfo}>
          🔒 Notes are saved automatically and never deleted
        </span>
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

  const handleSave = () => {
    onSave(disposition, callbackDate ? `${callbackDate}T${callbackTime || "09:00"}` : undefined, notes);
  };

  return (
    <div className={styles.dispositionPanel}>
      <h3 className={styles.dispositionTitle}>📋 Save Disposition</h3>
      <div className={styles.dispositionForm}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Result</label>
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

        {(disposition === "callback") && (
          <div className={styles.callbackFields}>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>Date</label>
              <input type="date" className={styles.fieldInput} value={callbackDate} onChange={(e) => setCallbackDate(e.target.value)} />
            </div>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>Time</label>
              <input type="time" className={styles.fieldInput} value={callbackTime} onChange={(e) => setCallbackTime(e.target.value)} />
            </div>
          </div>
        )}

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Notes</label>
          <textarea
            className={styles.notesTextarea}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What was discussed..."
            rows={3}
          />
        </div>

        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            className={styles.saveButton}
            style={{ flex: 1 }}
            onClick={handleSave}
            disabled={!disposition}
            type="button"
          >
            ✓ Save Disposition
          </button>
          <button
            className={styles.saveButton}
            style={{ flex: 1, background: "var(--muted)" }}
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

function DtmfKeypad({ onDigit, onSend }: { onDigit: (d: string) => void; onSend: () => void }) {
  const keys = ["1","2","3","4","5","6","7","8","9","*","0","#"];
  return (
    <div className={styles.dtmfKeypad}>
      {keys.map((k) => (
        <button key={k} className={styles.dtmfKey} onClick={() => onDigit(k)} type="button">{k}</button>
      ))}
      <button className={`${styles.dtmfKey} ${styles.dtmfSend}`} onClick={onSend} type="button">Call</button>
    </div>
  );
}

export default function AgentPage() {
  const { locale, dict, role } = getAppContext();
  const lead = CURRENT_LEAD;
  const script = CAMPAIGN_SCRIPT;

  const [callState, setCallState] = useState<CallState>("idle");
  const [phoneStatus, setPhoneStatus] = useState<PhoneStatus>("connected");
  const [muted, setMuted] = useState(false);
  const [showDtmf, setShowDtmf] = useState(false);
  const [showDisposition, setShowDisposition] = useState(false);
  const [scriptOpen, setScriptOpen] = useState(true);
  const [currentSection, setCurrentSection] = useState(0);
  const [callSeconds, setCallSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [copied, setCopied] = useState(false);

  // Call timer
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
    if (callState === "connected" || callState === "ringing") {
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
    console.log("Disposition saved:", { disposition, callbackDate, notes });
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
    <AppShell dict={dict} locale={locale} role={role} active="/app/agent">
      <div className={styles.desktop}>
        {/* Header */}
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
                { value: AGENT_STATS.callsToday, label: "Calls" },
                { value: `${AGENT_STATS.talkTimeMinutes}m`, label: "Talk" },
                { value: AGENT_STATS.conversions, label: "Won" },
                { value: AGENT_STATS.callbacksDue, label: "Callbacks" },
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
              title={phoneStatus === "disconnected" ? "Click to reconnect" : undefined}
            >
              <span className={styles.phoneStatusDot} />
              <span>
                {phoneStatus === "connected"
                  ? "Phone Connected"
                  : phoneStatus === "connecting"
                  ? "Connecting..."
                  : phoneStatus === "disconnected"
                  ? "Disconnected"
                  : "Phone Error"}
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

        {/* Main 2-column layout */}
        <div className={styles.main}>
          {/* LEFT COLUMN */}
          <div className={styles.leftCol}>
            {/* Call Controls */}
            <CallControls
              callState={callState}
              onDial={handleDial}
              onHangup={handleHangup}
              muted={muted}
              onMute={() => setMuted(!muted)}
              onHold={() => setCallState(callState === "on_hold" ? "connected" : "on_hold")}
              onTransfer={() => alert("Transfer: Enter number or select agent")}
              onDtmf={() => setShowDtmf(!showDtmf)}
            />

            {/* DTMF Keypad */}
            {showDtmf && (
              <DtmfKeypad
                onDigit={(d) => console.log("DTMF:", d)}
                onSend={() => setShowDtmf(false)}
              />
            )}

            {/* Current Lead */}
            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>Current Lead</h2>
              <div className={styles.leadCard}>
                <div className={styles.leadHeader}>
                  <div>
                    <h3 className={styles.leadName}>{lead.firstName} {lead.lastName}</h3>
                    <p className={styles.leadCompany}>{lead.company}{lead.jobTitle ? ` · ${lead.jobTitle}` : ""}</p>
                  </div>
                  <div className={styles.badgeRow}>
                    <span className={`${styles.badge} ${styles[`priority_${lead.priority}`]}`}>
                      ⚡ {lead.priority}
                    </span>
                    <span className={`${styles.badge} ${styles[`status_${lead.status}`]}`}>
                      {lead.status}
                    </span>
                    <span className={`${styles.badge} ${styles[`consent_${lead.consentStatus}`]}`}>
                      ✓ {lead.consentStatus}
                    </span>
                  </div>
                </div>
                <div className={styles.leadFields}>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>Phone</span>
                    <span
                      className={`${styles.leadFieldValue} ${styles.phoneClickable}`}
                      onClick={handleCopyPhone}
                      title="Click to copy"
                    >
                      {lead.phone} {copied && "✓ copied"}
                    </span>
                  </div>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>Email</span>
                    <span className={styles.leadFieldValue}>{lead.email || "—"}</span>
                  </div>
                  <div className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>Last Contact</span>
                    <span className={styles.leadFieldValue}>
                      {lead.lastContactAt ? formatDate(lead.lastContactAt) : "Never"}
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
                        {lead.tags.map((tag) => (
                          <span key={tag} className={styles.badge}>{tag}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Call History */}
            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>Call History</h2>
              <div className={styles.callHistoryList}>
                {CALL_HISTORY.map((call) => (
                  <div key={call.id} className={styles.callRecord}>
                    <div className={styles.callRecordIcon}>📞</div>
                    <div className={styles.callRecordMeta}>
                      <div className={styles.callRecordTop}>
                        <span className={styles.callDate}>{formatDate(call.date)}</span>
                        <span className={styles.callDuration}>{formatDuration(call.durationSec)}</span>
                        <span className={styles.callDisposition}>{call.disposition}</span>
                        {call.recordingAvailable && <span style={{ fontSize: "0.72rem", color: "var(--muted)" }}>🔊</span>}
                      </div>
                      <p className={styles.callNotes}>{call.notes}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Script Panel */}
            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>Call Script</h2>
              <div className={styles.scriptPanel}>
                <button
                  className={styles.scriptHeader}
                  onClick={() => setScriptOpen(!scriptOpen)}
                  type="button"
                >
                  <div>
                    <span className={styles.scriptTitle}>{script.name}</span>
                    <span className={styles.scriptVersion}> v{script.version}</span>
                  </div>
                  <span className={`${styles.scriptToggle} ${scriptOpen ? styles.open : ""}`}>▼</span>
                </button>
                {scriptOpen && (
                  <div className={styles.scriptSections}>
                    {script.sections.map((section, idx) => (
                      <ScriptSectionComponent
                        key={section.id}
                        section={section}
                        lead={lead}
                        defaultOpen={idx === currentSection}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Next Lead */}
            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>Next Lead</h2>
              <div className={styles.nextLead}>
                <div className={styles.nextLeadIcon}>📋</div>
                <div className={styles.nextLeadInfo}>
                  <span className={styles.nextLeadName}>{NEXT_LEAD.firstName} {NEXT_LEAD.lastName}</span>
                  <span className={styles.nextLeadCompany}>{NEXT_LEAD.company}</span>
                  <span className={styles.nextLeadPhone}>{NEXT_LEAD.phone}</span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div className={styles.rightCol}>
            {/* Notes Panel */}
            <NotesPanel leadId={lead.id} />

            {/* Disposition Panel (after call) */}
            {showDisposition && (
              <DispositionPanel
                onSave={handleSaveDisposition}
                onCancel={() => { setShowDisposition(false); setCallSeconds(0); }}
              />
            )}

            {/* Quick stats */}
            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>My Stats Today</h2>
              <div className={styles.leadFields}>
                {[
                  { label: "Calls Made", value: AGENT_STATS.callsToday },
                  { label: "Talk Time", value: `${AGENT_STATS.talkTimeMinutes} min` },
                  { label: "Conversions", value: AGENT_STATS.conversions },
                  { label: "Conversion Rate", value: `${AGENT_STATS.callsToday > 0 ? Math.round(AGENT_STATS.conversions / AGENT_STATS.callsToday * 100) : 0}%` },
                  { label: "Callbacks Due", value: AGENT_STATS.callbacksDue },
                  { label: "Leads Assigned", value: AGENT_STATS.leadsAssigned },
                ].map(({ label, value }) => (
                  <div key={label} className={styles.leadField}>
                    <span className={styles.leadFieldLabel}>{label}</span>
                    <span className={styles.leadFieldValue}>{value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <footer className={styles.bottomBar}>
          <div className={styles.bottomStats}>
            <span className={styles.bottomStat}>
              📞 <strong>{AGENT_STATS.callsToday}</strong> calls today
            </span>
            <span className={styles.bottomStat}>
              ⏱ <strong>{AGENT_STATS.talkTimeMinutes}m</strong> talk time
            </span>
            <span className={styles.bottomStat}>
              🔔 <strong>{AGENT_STATS.callbacksDue}</strong> callbacks due
            </span>
          </div>
          <div className={styles.bottomLinks}>
            <Link href="/app/callbacks" className={styles.quickLink}>Callbacks ({AGENT_STATS.callbacksDue})</Link>
            <Link href="/app/leads" className={styles.quickLink}>My Leads</Link>
            <Link href="/app/campaigns" className={styles.quickLink}>Campaigns</Link>
          </div>
        </footer>
      </div>
    </AppShell>
  );
}
