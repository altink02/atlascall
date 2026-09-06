"use client";

import { useEffect, useState } from "react";
import type { ScriptaDoc } from "@/lib/scripta";
import {
  DEFAULT_SCRIPTA,
  getActiveScripta,
  interpolateScript,
  readScriptaStore,
  writeScriptaStore,
} from "@/lib/scripta";
import { useToast } from "@/components/app-toast";
import { safeDataAttachmentUrl } from "@/lib/safe-url";
import styles from "./scripta-panel.module.css";

type LeadCtx = {
  firstName: string;
  lastName: string;
  company?: string | null;
  agentName?: string;
};

type Labels = {
  empty: string;
  adminNotes: string;
  files: string;
  save: string;
  saved: string;
  objectionHandlers?: string;
  /** Brand chip — Scripta (master) or Stilolaps (agent pad) */
  brand?: string;
  edit?: string;
  editHint?: string;
};

type Props = {
  lead: LeadCtx;
  agentName?: string;
  authMode?: "demo" | "real";
  canEdit?: boolean;
  /** Option D: agents edit personal copy, not master script */
  usePersonalCopy?: boolean;
  /** Option D: scope personal copy per campaign */
  campaignId?: string | null;
  /** Open in notepad edit mode when personal copy is available */
  notepadMode?: boolean;
  labels: Labels;
};

export function ScriptaPanel({
  lead,
  agentName = "Agent",
  authMode = "demo",
  canEdit = false,
  usePersonalCopy = false,
  campaignId = null,
  notepadMode = false,
  labels,
}: Props) {
  const { notify } = useToast();
  const [script, setScript] = useState<ScriptaDoc | null>(null);
  const [copyId, setCopyId] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(Boolean(notepadMode && canEdit && usePersonalCopy));
  const [draftText, setDraftText] = useState("");
  const [saving, setSaving] = useState(false);

  const brandLabel = labels.brand ?? (usePersonalCopy ? "Stilolaps" : "Scripta");

  async function load() {
    if (authMode === "real") {
      try {
        const activeRes = await fetch("/api/proxy/scripts/active");
        if (!activeRes.ok) throw new Error("no active");
        const activeJson = await activeRes.json();
        const master = activeJson.data as ScriptaDoc | null;
        if (!master) {
          setScript(null);
          setDraftText("");
          return;
        }

        if (usePersonalCopy && canEdit) {
          const copyQuery = campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : "";
          const copyRes = await fetch(`/api/proxy/scripts/${master.id}/agent-copy${copyQuery}`);
          if (copyRes.ok) {
            const copyJson = await copyRes.json();
            const copy = copyJson.data as {
              id: string;
              bodyText: string;
              sections: unknown[];
              notes: string;
              masterName: string;
            };
            setCopyId(copy.id);
            setScript({
              ...master,
              name: copy.masterName ?? master.name,
              bodyText: copy.bodyText,
              sections: (copy.sections as ScriptaDoc["sections"]) ?? master.sections,
              notes: copy.notes ?? master.notes,
            });
            setDraftText(copy.bodyText ?? "");
            return;
          }
        }

        setScript(master);
        setDraftText(master.bodyText ?? "");
        setCopyId(null);
        return;
      } catch {
        // LIVE fail-closed: never fall back to demo/localStorage Scripta.
        setScript(null);
        setDraftText("");
        setCopyId(null);
        return;
      }
    }
    const stored = readScriptaStore();
    const active = getActiveScripta(stored.length ? stored : [DEFAULT_SCRIPTA]);
    setScript(active);
    setDraftText(active?.bodyText ?? "");
  }

  useEffect(() => {
    void load();
    const onUpdate = () => void load();
    window.addEventListener("scripta-updated", onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener("scripta-updated", onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [authMode, campaignId, canEdit, usePersonalCopy]);

  async function saveScript() {
    if (!script || !canEdit) return;
    setSaving(true);
    const updated: ScriptaDoc = {
      ...script,
      bodyText: draftText,
      sections: [{ id: "main", title: "Script", content: draftText }],
      updatedAt: new Date().toISOString(),
    };

    if (authMode === "real") {
      try {
        const url = usePersonalCopy && copyId
          ? `/api/proxy/scripts/agent-copy/${copyId}`
          : `/api/proxy/scripts/${script.id}`;
        const res = await fetch(url, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ bodyText: draftText, sections: updated.sections }),
        });
        if (!res.ok) throw new Error("Save failed");
        setScript(updated);
        setEditing(false);
        setSaving(false);
        notify(labels.saved, "success");
        window.dispatchEvent(new Event("scripta-updated"));
        return;
      } catch {
        notify(labels.save, "error");
        setSaving(false);
        return;
      }
    }

    const stored = readScriptaStore();
    const next = stored.map((s) => (s.id === script.id ? updated : s));
    writeScriptaStore(next.length ? next : [updated]);
    setScript(updated);
    setEditing(false);
    setSaving(false);
    notify(labels.saved, "success");
    window.dispatchEvent(new Event("scripta-updated"));
  }

  if (!script) {
    return (
      <div className={styles.empty}>
        <p>{labels.empty}</p>
      </div>
    );
  }

  const ctx = {
    firstName: lead.firstName,
    lastName: lead.lastName,
    company: lead.company ?? "",
    agentName,
    productName: "ChezRelais AK",
  };

  const sections =
    script.sections?.length > 0
      ? script.sections
      : script.bodyText
        ? [{ id: "main", title: "Script", content: script.bodyText }]
        : [];

  const talkSections = sections.filter((s) => !s.id.startsWith("objection"));
  const objectionSections = sections.filter((s) => s.id.startsWith("objection"));

  return (
    <div className={`${styles.panel}${notepadMode ? ` ${styles.notepad}` : ""}`}>
      <div className={styles.headerRow}>
        <button type="button" className={styles.header} onClick={() => setExpanded(!expanded)}>
          <div>
            <span className={`${styles.brand}${usePersonalCopy ? ` ${styles.brandStilolaps}` : ""}`}>
              {brandLabel}
            </span>
            <span className={styles.title}>{script.name}</span>
            <span className={styles.version}>v{script.versionNum ?? script.version}</span>
          </div>
          <span className={`${styles.chevron} ${expanded ? styles.open : ""}`} aria-hidden="true">
            ▼
          </span>
        </button>
        {canEdit && expanded ? (
          <button
            type="button"
            className={styles.editBtn}
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? labels.save : (labels.edit ?? "Edit")}
          </button>
        ) : null}
      </div>

      {expanded && (
        <div className={styles.body}>
          {notepadMode && canEdit && labels.editHint ? (
            <p className={styles.editHint}>{labels.editHint}</p>
          ) : null}
          {editing && canEdit ? (
            <>
              <textarea
                className={`${styles.editArea}${notepadMode ? ` ${styles.editAreaNotepad}` : ""}`}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                rows={notepadMode ? 12 : 8}
                aria-label={brandLabel}
              />
              <button type="button" className={styles.saveBtn} disabled={saving} onClick={() => void saveScript()}>
                {labels.save}
              </button>
            </>
          ) : (
            talkSections.map((section) => {
              const isOpen = openSections[section.id] !== false;
              return (
                <div key={section.id} className={styles.section}>
                  <button
                    type="button"
                    className={styles.sectionHead}
                    onClick={() =>
                      setOpenSections((prev) => ({ ...prev, [section.id]: !isOpen }))
                    }
                  >
                    <span>{section.title}</span>
                    <span className={styles.sectionChevron}>{isOpen ? "▲" : "▼"}</span>
                  </button>
                  {isOpen && (
                    <div className={styles.sectionBody}>
                      {interpolateScript(section.content, ctx)
                        .split("\n")
                        .map((line, i) => (
                          <p key={i}>{line || "\u00A0"}</p>
                        ))}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {!editing && objectionSections.length > 0 ? (
            <div className={styles.objectionsBlock}>
              <h4 className={styles.notesTitle}>{labels.objectionHandlers ?? "Objections"}</h4>
              {objectionSections.map((section) => {
                const isOpen = openSections[section.id] === true;
                return (
                  <div key={section.id} className={styles.objectionItem}>
                    <button
                      type="button"
                      className={styles.objectionHead}
                      onClick={() =>
                        setOpenSections((prev) => ({ ...prev, [section.id]: !isOpen }))
                      }
                    >
                      {section.title.replace(/^Objection —\s*/i, "")}
                    </button>
                    {isOpen ? (
                      <p className={styles.objectionBody}>{interpolateScript(section.content, ctx)}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          {script.notes ? (
            <div className={styles.notesBlock}>
              <h4 className={styles.notesTitle}>{labels.adminNotes}</h4>
              <p>{interpolateScript(script.notes, ctx)}</p>
            </div>
          ) : null}

          {script.attachments?.length > 0 ? (
            <div className={styles.attachments}>
              <h4 className={styles.notesTitle}>{labels.files}</h4>
              <ul>
                {script.attachments.map((att) => (
                  <li key={att.id}>
                    <button
                      type="button"
                      className={styles.attachmentBtn}
                      onClick={() => {
                        const dataUrl = safeDataAttachmentUrl(att.mimeType, att.content);
                        if (!dataUrl) return;
                        const link = document.createElement("a");
                        link.href = dataUrl;
                        link.download = att.name;
                        link.rel = "noopener";
                        link.click();
                      }}
                    >
                      {att.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
