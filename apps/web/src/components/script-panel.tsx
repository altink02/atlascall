"use client";

import { useState, useRef } from "react";
import styles from "@/app/app/leads/leads.module.css";
import type { ScriptSection, CurrentLead } from "@/demo/agent-data";

type Props = {
  script: {
    id: string;
    name: string;
    version: string;
    sections: ScriptSection[];
  };
  lead: CurrentLead;
  collapsed?: boolean;
};

function replaceVariables(text: string, lead: CurrentLead): string {
  const map: Record<string, string> = {
    first_name: lead.firstName,
    last_name: lead.lastName,
    company: lead.company || "votre entreprise",
    agent_name: "Agent",
    product_name: "ChezRelais AK",
  };
  return text.replace(/\{\{(\w+)\}\}/g, (_, key) => map[key] ?? `{{${key}}}`);
}

export function ScriptPanel({ script, lead, collapsed: defaultCollapsed = false }: Props) {
  const [open, setOpen] = useState(!defaultCollapsed);
  const [openSections, setOpenSections] = useState<Set<number>>(new Set([0]));

  const toggleSection = (idx: number) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  return (
    <div className={styles.scriptPanel}>
      <button
        className={styles.scriptHeader}
        onClick={() => setOpen(!open)}
        type="button"
      >
        <div>
          <span className={styles.scriptTitle}>{script.name}</span>
          <span className={styles.scriptVersion}> v{script.version}</span>
        </div>
        <span className={`${styles.scriptChevron} ${open ? styles.open : ""}`}>▼</span>
      </button>

      {open && (
        <div className={styles.scriptSections}>
          {script.sections.map((section, idx) => (
            <div key={section.id} className={styles.scriptSection}>
              <button
                className={styles.scriptSectionHeader}
                onClick={() => toggleSection(idx)}
                type="button"
              >
                <span>{section.title}</span>
                <span style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                  {openSections.has(idx) ? "▲" : "▼"}
                </span>
              </button>
              {openSections.has(idx) && (
                <div className={styles.scriptSectionBody}>
                  {replaceVariables(section.content, lead)
                    .split("\n")
                    .map((line, i) => (
                      <p key={i} style={{ margin: "0 0 0.4rem" }}>
                        {line.startsWith("✓") || line.startsWith("-") ? (
                          <span style={{ color: "var(--accent)" }}>{line}</span>
                        ) : (
                          line
                        )}
                      </p>
                    ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
