"use client";

import { useState } from "react";
import styles from "./module-info.module.css";

export type ModuleInfoContent = {
  title: string;
  purpose: string;
  who: string;
  workflow: string[];
  rules?: string[];
};

type Props = {
  buttonLabel: string;
  closeLabel: string;
  whoLabel: string;
  workflowLabel: string;
  rulesLabel: string;
  content: ModuleInfoContent;
};

export function ModuleInfo({
  buttonLabel,
  closeLabel,
  whoLabel,
  workflowLabel,
  rulesLabel,
  content,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className={styles.wrap}>
      <button type="button" className={styles.trigger} onClick={() => setOpen(true)}>
        ⓘ {buttonLabel}
      </button>
      {open ? (
        <>
          <button
            type="button"
            className={styles.overlay}
            aria-label={closeLabel}
            onClick={() => setOpen(false)}
          />
          <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="module-info-title">
            <h2 id="module-info-title" className={styles.title}>
              {content.title}
            </h2>
            <p className={styles.text}>{content.purpose}</p>
            <h3 className={styles.sectionTitle}>{whoLabel}</h3>
            <p className={styles.text}>{content.who}</p>
            <h3 className={styles.sectionTitle}>{workflowLabel}</h3>
            <ol className={styles.list}>
              {content.workflow.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {content.rules && content.rules.length > 0 ? (
              <>
                <h3 className={styles.sectionTitle}>{rulesLabel}</h3>
                <ul className={styles.list}>
                  {content.rules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              </>
            ) : null}
            <div className={styles.closeRow}>
              <button type="button" className={styles.closeBtn} onClick={() => setOpen(false)}>
                {closeLabel}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
