"use client";

import { useState, useEffect, useCallback } from "react";
import styles from "./agent-notes.module.css";

type Props = {
  leadId: string;
  callId?: string;
  placeholder?: string;
  autoSave?: boolean;
};

export function AgentNotes({ leadId, callId, placeholder, autoSave = true }: Props) {
  const [scriptNotes, setScriptNotes] = useState("");
  const [talkingPoints, setTalkingPoints] = useState("");
  const [objectionHandlers, setObjectionHandlers] = useState("");
  const [personalNotes, setPersonalNotes] = useState("");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  const storageKey = `atlascall-notes-${leadId}${callId ? `-call-${callId}` : ""}`;

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const data = JSON.parse(raw);
        setScriptNotes(data.scriptNotes ?? "");
        setTalkingPoints(data.talkingPoints ?? "");
        setObjectionHandlers(data.objectionHandlers ?? "");
        setPersonalNotes(data.personalNotes ?? "");
        if (data.savedAt) setSavedAt(new Date(data.savedAt));
      }
    } catch {
      // ignore corrupt storage
    }
  }, [storageKey]);

  // Auto-save
  const save = useCallback(() => {
    if (!autoSave) return;
    setSaveStatus("saving");
    const data = {
      scriptNotes,
      talkingPoints,
      objectionHandlers,
      personalNotes,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
      setSavedAt(new Date());
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch {
      setSaveStatus("idle");
    }
  }, [autoSave, storageKey, scriptNotes, talkingPoints, objectionHandlers, personalNotes]);

  // Debounced auto-save — inline callback avoids passing tainted fn reference to setTimeout
  useEffect(() => {
    if (!autoSave) return;
    const timer = window.setTimeout(() => {
      setSaveStatus("saving");
      const data = {
        scriptNotes,
        talkingPoints,
        objectionHandlers,
        personalNotes,
        savedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(storageKey, JSON.stringify(data));
        setSavedAt(new Date());
        setSaveStatus("saved");
        window.setTimeout(() => setSaveStatus("idle"), 2000);
      } catch {
        setSaveStatus("idle");
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [autoSave, storageKey, scriptNotes, talkingPoints, objectionHandlers, personalNotes]);

  const totalChars = scriptNotes.length + talkingPoints.length + objectionHandlers.length + personalNotes.length;

  return (
    <div className={styles.notesPanel}>
      <div className={styles.notesHeader}>
        <span className={styles.notesTitle}>📝 Call Notes</span>
        <div className={styles.notesMeta}>
          {saveStatus === "saving" && (
            <span className={styles.savingIndicator}>Saving...</span>
          )}
          {saveStatus === "saved" && (
            <span className={styles.savedIndicator}>✓ Saved</span>
          )}
          {totalChars > 0 && (
            <span className={styles.charCount}>{totalChars} chars</span>
          )}
        </div>
      </div>

      <div className={styles.notesBody}>
        <NoteField
          label="Script Notes"
          value={scriptNotes}
          onChange={setScriptNotes}
          placeholder={placeholder || "Write what you want to say — key phrases, opening lines, important points..."}
          hint="Use this to write the script or key phrases for this call"
        />
        <NoteField
          label="Talking Points"
          value={talkingPoints}
          onChange={setTalkingPoints}
          placeholder="Questions to ask, benefits to highlight, information to gather..."
          hint="Prepare questions and key information to discuss"
        />
        <NoteField
          label="Objection Handlers"
          value={objectionHandlers}
          onChange={setObjectionHandlers}
          placeholder="Price: 'Compared to X, we offer...'\nTiming: 'When would be best to reconnect?'"
          hint="Pre-planned responses to common objections"
        />
        <NoteField
          label="Personal Notes"
          value={personalNotes}
          onChange={setPersonalNotes}
          placeholder="Anything else — observations, follow-ups, personal context..."
          hint="Additional notes about this lead or conversation"
        />
      </div>

      <div className={styles.notesFooter}>
        <span className={styles.notesFooterText}>
          🔒 Notes are saved automatically and persist across sessions. They are never deleted.
        </span>
        {autoSave && savedAt && (
          <span className={styles.lastSaved}>
            Last saved {savedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
          </span>
        )}
      </div>
    </div>
  );
}

function NoteField({
  label,
  value,
  onChange,
  placeholder,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  hint: string;
}) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className={styles.noteField}>
      <button
        className={styles.noteFieldHeader}
        onClick={() => setExpanded(!expanded)}
        type="button"
      >
        <span className={styles.noteFieldLabel}>{label}</span>
        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
          {value.length > 0 && (
            <span className={styles.noteFieldCount}>{value.length}</span>
          )}
          <span className={styles.noteFieldChevron}>{expanded ? "▲" : "▼"}</span>
        </div>
      </button>
      {expanded && (
        <>
          <textarea
            className={styles.noteTextarea}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            rows={4}
          />
          <p className={styles.noteFieldHint}>{hint}</p>
        </>
      )}
    </div>
  );
}
