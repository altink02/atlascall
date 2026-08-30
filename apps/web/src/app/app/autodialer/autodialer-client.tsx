"use client";

import { useState, useEffect, useRef } from "react";
import { DEMO_LEADS, DEMO_CAMPAIGNS } from "@/demo/seed";
import type { DemoLead } from "@/demo/seed";
import shared from "@/components/module-page.module.css";
import styles from "./autodialer.module.css";
import { useDictionary } from "@/i18n/client-dict";
import { t } from "@/i18n/format";

type DialState = "idle" | "queued" | "dialing" | "ringing" | "connected" | "failed";

const CAMPAIGN = DEMO_CAMPAIGNS[0]!;

export function AutodialerClient() {
  const dict = useDictionary();
  const au = dict.autodialerUi;
  const demo = dict.demo;
  const [dialState, setDialState] = useState<DialState>("idle");
  const [queueSize, setQueueSize] = useState(DEMO_LEADS.length);
  const [callCount, setCallCount] = useState(0);
  const [connectedCount, setConnectedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [currentLead, setCurrentLead] = useState<DemoLead | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [selectedMode, setSelectedMode] = useState("preview");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (dialState === "connected") {
      timerRef.current = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      if (dialState === "idle") setCallSeconds(0);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [dialState]);

  const startQueue = () => {
    setDialState("queued");
    const next = DEMO_LEADS[callCount % DEMO_LEADS.length]!;
    setCurrentLead(next);
    setTimeout(() => {
      setDialState("dialing");
      setTimeout(() => {
        setDialState("ringing");
        setTimeout(() => {
          setDialState("connected");
          setCallCount((c) => c + 1);
          setConnectedCount((c) => c + 1);
        }, 2000);
      }, 1000);
    }, 500);
  };

  const hangup = () => {
    if (dialState === "connected" || dialState === "ringing" || dialState === "dialing") {
      setDialState("failed");
      setFailedCount((c) => c + 1);
      setTimeout(() => setDialState("idle"), 500);
    }
  };

  const handleDisposition = () => {
    setQueueSize((q) => Math.max(0, q - 1));
    setDialState("idle");
    if (queueSize <= 1) setCurrentLead(null);
  };

  const fmtTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  const statusLabel =
    dialState === "idle"
      ? au.statusReady
      : dialState === "queued"
        ? au.statusQueued
        : dialState === "dialing"
          ? au.statusDialing
          : dialState === "ringing"
            ? au.statusRinging
            : dialState === "connected"
              ? au.statusConnected
              : au.statusFailed;

  const avatarClass =
    dialState === "connected"
      ? `${styles.avatar} ${styles.avatarConnected}`
      : dialState === "ringing" || dialState === "dialing"
        ? `${styles.avatar} ${styles.avatarRinging}`
        : styles.avatar;

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{au.eyebrow}</p>
          <h1 className={shared.heroTitle}>{demo.pageAutodialer}</h1>
          <p className={shared.heroLead}>
            {dict.common.campaign}: <strong>{CAMPAIGN.name}</strong> · {dict.common.mode}: <strong>{selectedMode}</strong>
          </p>
        </div>
        <div className={shared.chipRow}>
          <span className={styles.statusMuted}>{dict.common.mode}</span>
          {["manual", "preview", "progressive"].map((mode) => (
            <button
              key={mode}
              type="button"
              className={selectedMode === mode ? shared.chipActive : shared.chip}
              onClick={() => setSelectedMode(mode)}
            >
              {mode}
            </button>
          ))}
        </div>
      </header>

      <div className={shared.statsRow}>
        {[
          { label: au.inQueue, value: queueSize.toString(), color: "var(--accent)" },
          { label: au.callsMade, value: callCount.toString(), color: "var(--fg)" },
          { label: au.connected, value: connectedCount.toString(), color: "var(--success)" },
          { label: au.failed, value: failedCount.toString(), color: "var(--warn)" },
          {
            label: au.conversion,
            value: callCount > 0 ? `${Math.round((connectedCount / callCount) * 100)}%` : "—",
            color: "var(--accent)",
          },
        ].map(({ label, value, color }) => (
          <article key={label} className={shared.statCard}>
            <span className={shared.statValue} style={{ color }}>
              {value}
            </span>
            <span className={shared.statLabel}>{label}</span>
          </article>
        ))}
      </div>

      <div className={shared.grid2}>
        <div className={styles.callPanel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>{au.currentCall}</span>
            <span className={styles.statusMuted}>{statusLabel}</span>
          </div>
          <div className={styles.callBody}>
            {currentLead ? (
              <div className={styles.callCenter}>
                <div className={styles.cliRow}>
                  <span className={styles.cliNumber}>{CAMPAIGN.dialerNumber}</span>
                  <span className={styles.cliBadge}>{au.cli}</span>
                </div>
                <div className={avatarClass}>
                  {dialState === "connected" ? "🔊" : dialState === "ringing" ? "📲" : "📞"}
                </div>
                <h2 className={styles.leadName}>{currentLead.name}</h2>
                <p className={styles.leadCompany}>{currentLead.company}</p>
                <p className={styles.leadPhone}>{currentLead.phone}</p>
                {dialState === "connected" && (
                  <div className={styles.timer}>{fmtTime(callSeconds)}</div>
                )}
                <div className={styles.actions}>
                  {dialState === "idle" && (
                    <button
                      type="button"
                      className={`${styles.actionBig} ${styles.actionSuccess}`}
                      onClick={startQueue}
                    >
                      {au.startQueue} ({queueSize})
                    </button>
                  )}
                  {(dialState === "dialing" || dialState === "ringing") && (
                    <button
                      type="button"
                      className={`${styles.actionBig} ${styles.actionDanger}`}
                      onClick={hangup}
                    >
                      {dict.common.cancel}
                    </button>
                  )}
                  {dialState === "connected" && (
                    <>
                      <button
                        type="button"
                        className={`${styles.actionBig} ${styles.actionDanger}`}
                        onClick={hangup}
                      >
                        {demo.hangup}
                      </button>
                      <div className={styles.dispGrid}>
                        {[au.interested, au.callback, au.noAnswer, au.busy].map((disp) => (
                          <button
                            key={disp}
                            type="button"
                            className={styles.dispBtn}
                            onClick={handleDisposition}
                          >
                            {disp}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {dialState === "queued" && (
                    <p className={styles.statusMuted}>{au.waitingLead}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className={shared.emptyState}>
                <div className={styles.emptyIcon}>📞</div>
                <p>{au.queueEmpty}</p>
                <p className={styles.statusMuted}>{au.queueEmptySub}</p>
              </div>
            )}
          </div>
        </div>

        <div className={styles.callPanel}>
          <div className={shared.panelHead}>
            <span className={shared.panelHeadTitle}>{au.queue}</span>
            <span className={styles.statusMuted}>({queueSize} leads)</span>
          </div>
          <div className={styles.queueList}>
            {DEMO_LEADS.slice(0, Math.min(queueSize, 10)).map((lead, idx) => {
              const active = idx === 0 && dialState !== "idle";
              return (
                <div
                  key={lead.id}
                  className={active ? `${styles.queueItem} ${styles.queueItemActive}` : styles.queueItem}
                >
                  <span className={active ? `${styles.queueNum} ${styles.queueNumActive}` : styles.queueNum}>
                    {idx + 1}
                  </span>
                  <div className={styles.queueMeta}>
                    <p className={styles.queueName}>{lead.name}</p>
                    <p className={styles.queuePhone}>{lead.phone}</p>
                  </div>
                  <span className={styles.queueAttempts}>{lead.attempts}x</span>
                </div>
              );
            })}
            {queueSize > 10 && (
              <p className={shared.emptyState}>{t(dict, "autodialerUi.moreLeads", { count: String(queueSize - 10) })}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
