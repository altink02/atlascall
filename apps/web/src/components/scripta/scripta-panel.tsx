"use client";

import { useEffect, useState } from "react";
import type { ScriptaDoc } from "@/lib/scripta";
import {
  DEFAULT_SCRIPTA,
  SCRIPTA_STORAGE_KEY,
  getActiveScripta,
  interpolateScript,
  readScriptaStore,
} from "@/lib/scripta";
import styles from "./scripta-panel.module.css";

type LeadCtx = {
  firstName: string;
  lastName: string;
  company?: string | null;
  agentName?: string;
};

type Props = {
  lead: LeadCtx;
  agentName?: string;
  /** Demo: read from localStorage. Real: fetch /api/proxy/scripts/active */
  authMode?: "demo" | "real";
};

export function ScriptaPanel({ lead, agentName = "Agent", authMode = "demo" }: Props) {
  const [script, setScript] = useState<ScriptaDoc | null>(null);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    async function load() {
      if (authMode === "real") {
        try {
          const res = await fetch("/api/proxy/scripts/active");
          if (res.ok) {
            const json = await res.json();
            if (json.data) {
              setScript(json.data as ScriptaDoc);
              return;
            }
          }
        } catch { /* fall through */ }
      }
      const stored = readScriptaStore();
      const active = getActiveScripta(stored.length ? stored : [DEFAULT_SCRIPTA]);
      setScript(active);
    }
    load();

    const onUpdate = () => load();
    window.addEventListener("scripta-updated", onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener("scripta-updated", onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [authMode]);

  if (!script) {
    return (
      <div className={styles.empty}>
        <p>No Scripta published yet. Ask your admin to create one in Scripta.</p>
      </div>
    );
  }

  const ctx = {
    firstName: lead.firstName,
    lastName: lead.lastName,
    company: lead.company ?? "",
    agentName,
    productName: "AtlasCall",
  };

  const sections =
    script.sections?.length > 0
      ? script.sections
      : script.bodyText
        ? [{ id: "main", title: "Script", content: script.bodyText }]
        : [];

  return (
    <div className={styles.panel}>
      <button type="button" className={styles.header} onClick={() => setExpanded(!expanded)}>
        <div>
          <span className={styles.brand}>Scripta</span>
          <span className={styles.title}>{script.name}</span>
          <span className={styles.version}>v{script.versionNum ?? script.version}</span>
        </div>
        <span className={`${styles.chevron} ${expanded ? styles.open : ""}`} aria-hidden="true">
          ▼
        </span>
      </button>

      {expanded && (
        <div className={styles.body}>
          {sections.map((section) => {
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
          })}

          {script.notes ? (
            <div className={styles.notesBlock}>
              <h4 className={styles.notesTitle}>Admin notes</h4>
              <p>{interpolateScript(script.notes, ctx)}</p>
            </div>
          ) : null}

          {script.attachments?.length > 0 ? (
            <div className={styles.attachments}>
              <h4 className={styles.notesTitle}>Files</h4>
              <ul>
                {script.attachments.map((att) => (
                  <li key={att.id}>
                    {att.mimeType.startsWith("text/") || att.name.match(/\.(txt|md|csv)$/i) ? (
                      <details>
                        <summary>{att.name}</summary>
                        <pre className={styles.filePreview}>{att.content.slice(0, 4000)}</pre>
                      </details>
                    ) : (
                      <a
                        href={`data:${att.mimeType};base64,${att.content}`}
                        download={att.name}
                      >
                        {att.name}
                      </a>
                    )}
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
