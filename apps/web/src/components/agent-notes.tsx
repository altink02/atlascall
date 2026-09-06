"use client";

import { useState, useEffect, useCallback } from "react";
import type { AuthMode } from "@/auth/session-config";
import styles from "./agent-notes.module.css";

type LeadNoteRow = {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
};

type Labels = {
  title: string;
  personalNotes: string;
  scriptNotes: string;
  talkingPoints: string;
  objectionHandlers: string;
  placeholderPersonal: string;
  placeholderScript: string;
  placeholderTalking: string;
  placeholderObjection: string;
  save: string;
  saved: string;
  saving: string;
  empty: string;
  loadError: string;
  saveError: string;
  history: string;
  draftHint: string;
  apiHint: string;
};

type Props = {
  leadId: string;
  callId?: string;
  authMode?: AuthMode;
  autoSave?: boolean;
  labels: Labels;
};

function isDurableLeadId(leadId: string) {
  return Boolean(leadId) && !leadId.startsWith("demo") && !leadId.startsWith("manual-");
}

export function AgentNotes({
  leadId,
  callId,
  authMode = "demo",
  autoSave = true,
  labels,
}: Props) {
  const live = authMode === "real" && isDurableLeadId(leadId);

  if (live) {
    return (
      <LiveLeadNotes
        leadId={leadId}
        labels={labels}
        {...(callId ? { callId } : {})}
      />
    );
  }

  return (
    <DemoLocalNotes
      leadId={leadId}
      autoSave={autoSave}
      labels={labels}
      {...(callId ? { callId } : {})}
    />
  );
}

function LiveLeadNotes({
  leadId,
  callId,
  labels,
}: {
  leadId: string;
  callId?: string;
  labels: Labels;
}) {
  const [history, setHistory] = useState<LeadNoteRow[]>([]);
  const [draft, setDraft] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch(`/api/proxy/leads/${encodeURIComponent(leadId)}/history`);
      if (!res.ok) throw new Error("load failed");
      const json = await res.json();
      const notes = (json.data?.notes ?? []) as Array<Record<string, unknown>>;
      setHistory(
        notes.map((n) => ({
          id: String(n.id),
          body: String(n.body ?? ""),
          authorName: String(n.authorName ?? "Agent"),
          createdAt: String(n.createdAt ?? new Date().toISOString()),
        })),
      );
    } catch {
      setHistory([]);
      setLoadError(labels.loadError);
    }
  }, [leadId, labels.loadError]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveNote() {
    const note = draft.trim();
    if (!note || saveStatus === "saving") return;
    setSaveStatus("saving");
    try {
      const body = callId ? `${note}\n\n(call: ${callId})` : note;
      const res = await fetch(`/api/proxy/leads/${encodeURIComponent(leadId)}/notes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ note: body }),
      });
      if (!res.ok) throw new Error("save failed");
      setDraft("");
      setSaveStatus("saved");
      await load();
      window.setTimeout(() => setSaveStatus("idle"), 2000);
    } catch {
      setSaveStatus("error");
    }
  }

  return (
    <div className={styles.notesPanel}>
      <div className={styles.notesHeader}>
        <span className={styles.notesTitle}>{labels.title}</span>
        <div className={styles.notesMeta}>
          {saveStatus === "saving" && <span className={styles.savingIndicator}>{labels.saving}</span>}
          {saveStatus === "saved" && <span className={styles.savedIndicator}>{labels.saved}</span>}
          {saveStatus === "error" && <span className={styles.errorIndicator}>{labels.saveError}</span>}
        </div>
      </div>

      <div className={styles.notesBody}>
        <p className={styles.noteFieldHint}>{labels.apiHint}</p>
        {loadError ? <p className={styles.errorText}>{loadError}</p> : null}

        <label className={styles.composeLabel} htmlFor={`lead-note-${leadId}`}>
          {labels.personalNotes}
        </label>
        <textarea
          id={`lead-note-${leadId}`}
          className={styles.noteTextarea}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={labels.placeholderPersonal}
          rows={4}
        />
        <div className={styles.composeActions}>
          <button
            type="button"
            className={styles.saveBtn}
            onClick={() => void saveNote()}
            disabled={!draft.trim() || saveStatus === "saving"}
          >
            {labels.save}
          </button>
        </div>

        <div className={styles.historyBlock}>
          <h4 className={styles.historyTitle}>{labels.history}</h4>
          {history.length === 0 && !loadError ? (
            <p className={styles.emptyHistory}>{labels.empty}</p>
          ) : (
            <ul className={styles.historyList}>
              {history.map((n) => (
                <li key={n.id} className={styles.historyItem}>
                  <div className={styles.historyMeta}>
                    <span>{n.authorName}</span>
                    <span>{formatNoteTime(n.createdAt)}</span>
                  </div>
                  <p className={styles.historyBody}>{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function DemoLocalNotes({
  leadId,
  callId,
  autoSave,
  labels,
}: {
  leadId: string;
  callId?: string;
  autoSave: boolean;
  labels: Labels;
}) {
  const [scriptNotes, setScriptNotes] = useState("");
  const [talkingPoints, setTalkingPoints] = useState("");
  const [objectionHandlers, setObjectionHandlers] = useState("");
  const [personalNotes, setPersonalNotes] = useState("");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  const storageKey = `atlascall-notes-${leadId}${callId ? `-call-${callId}` : ""}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const data = JSON.parse(raw) as Record<string, string>;
      setScriptNotes(data.scriptNotes ?? "");
      setTalkingPoints(data.talkingPoints ?? "");
      setObjectionHandlers(data.objectionHandlers ?? "");
      setPersonalNotes(data.personalNotes ?? "");
      if (data.savedAt) setSavedAt(new Date(data.savedAt));
    } catch {
      /* ignore corrupt storage */
    }
  }, [storageKey]);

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

  const totalChars =
    scriptNotes.length + talkingPoints.length + objectionHandlers.length + personalNotes.length;

  return (
    <div className={styles.notesPanel}>
      <div className={styles.notesHeader}>
        <span className={styles.notesTitle}>{labels.title}</span>
        <div className={styles.notesMeta}>
          {saveStatus === "saving" && <span className={styles.savingIndicator}>{labels.saving}</span>}
          {saveStatus === "saved" && <span className={styles.savedIndicator}>{labels.saved}</span>}
          {totalChars > 0 && <span className={styles.charCount}>{totalChars}</span>}
        </div>
      </div>

      <div className={styles.notesBody}>
        <p className={styles.noteFieldHint}>{labels.draftHint}</p>
        <NoteField
          label={labels.scriptNotes}
          value={scriptNotes}
          onChange={setScriptNotes}
          placeholder={labels.placeholderScript}
        />
        <NoteField
          label={labels.talkingPoints}
          value={talkingPoints}
          onChange={setTalkingPoints}
          placeholder={labels.placeholderTalking}
        />
        <NoteField
          label={labels.objectionHandlers}
          value={objectionHandlers}
          onChange={setObjectionHandlers}
          placeholder={labels.placeholderObjection}
        />
        <NoteField
          label={labels.personalNotes}
          value={personalNotes}
          onChange={setPersonalNotes}
          placeholder={labels.placeholderPersonal}
        />
      </div>

      <div className={styles.notesFooter}>
        {autoSave && savedAt ? (
          <span className={styles.lastSaved}>
            {savedAt.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function NoteField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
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
        <div className={styles.noteFieldMeta}>
          {value.length > 0 ? <span className={styles.noteFieldCount}>{value.length}</span> : null}
          <span className={styles.noteFieldChevron}>{expanded ? "▲" : "▼"}</span>
        </div>
      </button>
      {expanded ? (
        <textarea
          className={styles.noteTextarea}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={4}
        />
      ) : null}
    </div>
  );
}

function formatNoteTime(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
