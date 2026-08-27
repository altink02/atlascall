"use client";

import { useEffect, useState } from "react";
import type { Dictionary } from "@/i18n/types";
import { type DemoRecording } from "@/demo/seed";
import { loadDemoRecordings } from "@/demo/recordings-store";
import styles from "../app.module.css";

type Props = { dict: Dictionary; locale: string };

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatWhen(iso: string, locale: string) {
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function RecordingsArchive({ dict, locale }: Props) {
  const [rows, setRows] = useState<DemoRecording[]>([]);
  const [selected, setSelected] = useState<DemoRecording | null>(null);

  useEffect(() => {
    const list = loadDemoRecordings();
    setRows(list);
    setSelected(list[0] ?? null);
  }, []);

  return (
    <>
      <p className={styles.hint}>{dict.recordingsPage.reviewHint}</p>
      <p className={styles.mutedSmall}>{dict.recordingsPage.savedForeverDemo}</p>

      {selected ? (
        <section className={styles.playerPanel} aria-label={dict.common.review}>
          <div>
            <strong>{selected.leadName}</strong>
            <span className={styles.mutedSmall}>
              {" "}
              · {selected.agentName} · {selected.campaignName}
            </span>
          </div>
          <audio
            key={selected.id}
            controls
            preload="none"
            src={selected.playUrl}
            className={styles.audio}
          />
        </section>
      ) : null}

      <table className={styles.table}>
        <thead>
          <tr>
            <th>{dict.recordingsPage.colWhen}</th>
            <th>{dict.recordingsPage.colAgent}</th>
            <th>{dict.recordingsPage.colLead}</th>
            <th>{dict.recordingsPage.colCampaign}</th>
            <th>{dict.recordingsPage.colDuration}</th>
            <th>{dict.recordingsPage.colRetention}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className={selected?.id === r.id ? styles.rowActive : undefined}
            >
              <td>{formatWhen(r.when, locale)}</td>
              <td>{r.agentName}</td>
              <td>{r.leadName}</td>
              <td>{r.campaignName}</td>
              <td>{formatDuration(r.durationSec)}</td>
              <td>{r.retainedUntil}</td>
              <td>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  onClick={() => setSelected(r)}
                >
                  {dict.common.play}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
