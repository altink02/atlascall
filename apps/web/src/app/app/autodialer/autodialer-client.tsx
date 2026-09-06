"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { DEMO_LEADS, DEMO_CAMPAIGNS } from "@/demo/seed";
import type { DemoLead } from "@/demo/seed";
import shared from "@/components/module-page.module.css";
import styles from "./autodialer.module.css";
import { ModuleInfo } from "@/components/module-info";
import { useToast } from "@/components/app-toast";
import { useDictionary } from "@/i18n/client-dict";
import { t } from "@/i18n/format";
import type { AuthMode } from "@/auth/session-config";
import { mapApiCampaign, proxyJson, type ApiCampaign } from "@/lib/live-api";
import { pollTestCallStatus } from "@/lib/telephony/poll-test-call";
import {
  dispositionForUnansweredStatus,
  isAnsweredTelephonyStatus,
} from "@/lib/telephony/auto-disposition";

type DialState = "idle" | "queued" | "dialing" | "ringing" | "connected" | "failed";

type LeadRow = { id: string; name: string; company: string; phone: string; attempts: number };

const MODES = ["manual", "preview", "progressive"] as const;

type Props = { authMode?: AuthMode };

export function AutodialerClient({ authMode = "demo" }: Props) {
  const dict = useDictionary();
  const au = dict.autodialerUi;
  const mi = dict.moduleInfo;
  const demo = dict.demo;
  const { notify } = useToast();
  const isLive = authMode === "real";

  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [campaignName, setCampaignName] = useState(DEMO_CAMPAIGNS[0]?.name ?? "Campaign");
  const [dialerNumber, setDialerNumber] = useState(DEMO_CAMPAIGNS[0]?.dialerNumber ?? "—");
  const [dialState, setDialState] = useState<DialState>("idle");
  const [queueSize, setQueueSize] = useState(isLive ? 0 : DEMO_LEADS.length);
  const [callCount, setCallCount] = useState(0);
  const [connectedCount, setConnectedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [currentLead, setCurrentLead] = useState<LeadRow | null>(null);
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [selectedMode, setSelectedMode] = useState<(typeof MODES)[number]>("preview");
  const [queuePreview, setQueuePreview] = useState<LeadRow[]>([]);
  const [loading, setLoading] = useState(isLive);
  const [telephonyHint, setTelephonyHint] = useState<string | null>(null);
  const [sipHealthHint, setSipHealthHint] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const callAnsweredRef = useRef(false);
  const autoWrappingRef = useRef(false);
  const campaignIdRef = useRef(campaignId);
  campaignIdRef.current = campaignId;
  const dialStateRef = useRef(dialState);
  dialStateRef.current = dialState;
  const autoContinueRef = useRef(true);

  const loadCampaign = useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    const res = await proxyJson<{ campaigns: ApiCampaign[] }>("campaigns?limit=50");
    if (res.ok && res.data?.campaigns?.length) {
      const running = res.data.campaigns.find((c) => c.state === "running")
        ?? res.data.campaigns.find((c) => c.state === "ready")
        ?? res.data.campaigns[0];
      if (running) {
        const mapped = mapApiCampaign(running);
        setCampaignId(running.id);
        setCampaignName(mapped.name);
        setDialerNumber(mapped.dialerNumber);
        setQueueSize(mapped.leads);
        setSelectedMode(
          mapped.mode === "manual" || mapped.mode === "preview" || mapped.mode === "progressive"
            ? mapped.mode
            : "preview",
        );
      }
    }
    const status = await proxyJson<{ telephonyConfigured?: boolean; telephonyProvider?: string }>("billing/status");
    if (status.ok && status.data && !status.data.telephonyConfigured) {
      setTelephonyHint("Add TELEPHONY_PROVIDER + API keys for live calls. Mock/simulated until then.");
    }
    const health = await proxyJson<{ ok?: boolean; detail?: string; health?: string }>("telephony/health");
    if (health.ok && health.data && health.data.ok === false) {
      setSipHealthHint(
        health.data.detail ||
          "SIP trunk is not registered. Outbound calls will fail until CommPeak registers (try SIP_TRANSPORT=tcp on the API).",
      );
    } else {
      setSipHealthHint(null);
    }
    setLoading(false);
  }, [isLive]);

  useEffect(() => {
    void loadCampaign();
  }, [loadCampaign]);

  const previewLead = queuePreview[0] ?? (isLive ? null : DEMO_LEADS[0] ?? null);
  const displayLead = currentLead ?? (previewLead ? {
    id: previewLead.id,
    name: previewLead.name,
    company: previewLead.company,
    phone: previewLead.phone,
    attempts: previewLead.attempts,
  } : null);

  const modeLabel = (mode: (typeof MODES)[number]) => {
    if (mode === "manual") return au.modeManual;
    if (mode === "preview") return au.modePreview;
    return au.modeProgressive;
  };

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

  const handleDisposition = async (
    disposition: string,
    opts?: { autoNext?: boolean; silent?: boolean; callId?: string | null },
  ) => {
    const callId = opts?.callId ?? currentCallId;
    if (isLive && callId) {
      await proxyJson("dialer/wrap-up", {
        method: "POST",
        body: JSON.stringify({ callId, disposition }),
      });
    }
    setDialState("idle");
    setCurrentLead(null);
    setCurrentCallId(null);
    callAnsweredRef.current = false;
    if (isLive) void loadCampaign();
    if (!opts?.silent) {
      if (disposition === "busy") notify("Busy — saved, next lead…", "info");
      else if (disposition === "no_answer") notify("No answer — saved, next lead…", "info");
    }
    const shouldNext = opts?.autoNext !== false && autoContinueRef.current && isLive;
    if (shouldNext) {
      window.setTimeout(() => {
        if (dialStateRef.current === "idle") void startQueueRef.current();
      }, 500);
    }
  };

  const autoWrapUnanswered = async (callId: string, disposition: "busy" | "no_answer") => {
    if (autoWrappingRef.current) return;
    autoWrappingRef.current = true;
    try {
      setFailedCount((c) => c + 1);
      setDialState("failed");
      await handleDisposition(disposition, { autoNext: true, silent: false, callId });
    } finally {
      autoWrappingRef.current = false;
    }
  };

  const startQueueRef = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    if (!isLive || !currentCallId) return;
    if (dialState !== "dialing" && dialState !== "ringing" && dialState !== "queued") return;
    const ac = new AbortController();
    const callId = currentCallId;
    void pollTestCallStatus({
      callId,
      signal: ac.signal,
      intervalMs: 2500,
      onStatus: (status) => {
        if (isAnsweredTelephonyStatus(status)) {
          callAnsweredRef.current = true;
          setDialState("connected");
          setConnectedCount((c) => c + 1);
          return false;
        }
        const unanswered = dispositionForUnansweredStatus(status);
        if (unanswered && !callAnsweredRef.current) {
          void autoWrapUnanswered(callId, unanswered);
          return false;
        }
        if (status === "failed" || status === "ended" || status === "completed") {
          if (!callAnsweredRef.current) {
            void autoWrapUnanswered(callId, "no_answer");
          } else {
            setDialState("idle");
            setCurrentCallId(null);
          }
          return false;
        }
        setDialState("ringing");
        return true;
      },
    });
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLive, currentCallId, dialState]);

  const startQueue = async () => {
    if (isLive) {
      if (!campaignId) {
        notify(au.queueEmptySub, "error");
        return;
      }
      setDialState("queued");
      callAnsweredRef.current = false;
      const res = await proxyJson<{
        blocked?: boolean;
        reasons?: string[];
        call?: { id: string; status: string };
        lead?: { id: string; firstName: string; lastName: string; company?: string; phone: string; attemptCount?: number };
        provider?: { status: string };
        telephonyMode?: string;
      }>("dialer/dial", {
        method: "POST",
        body: JSON.stringify({ campaignId }),
      });

      if (!res.ok) {
        notify(res.error ?? au.statusFailed, "error");
        setDialState("idle");
        return;
      }

      const data = res.data!;
      if (data.blocked) {
        notify(data.reasons?.join(", ") ?? "Blocked by compliance", "error");
        setDialState("idle");
        setFailedCount((c) => c + 1);
        void loadCampaign();
        return;
      }

      if (!data.lead || !data.call) {
        notify(au.queueEmpty, "info");
        setDialState("idle");
        return;
      }

      const lead: LeadRow = {
        id: data.lead.id,
        name: `${data.lead.firstName} ${data.lead.lastName}`.trim(),
        company: data.lead.company ?? "—",
        phone: data.lead.phone,
        attempts: data.lead.attemptCount ?? 0,
      };
      setCurrentLead(lead);
      setCurrentCallId(data.call.id);
      setCallCount((c) => c + 1);

      const st = data.call.status ?? data.provider?.status ?? "";
      if (isAnsweredTelephonyStatus(st)) {
        callAnsweredRef.current = true;
        setDialState("connected");
        setConnectedCount((c) => c + 1);
      } else if (st === "busy" || st === "no_answer" || st === "failed") {
        void autoWrapUnanswered(data.call.id, st === "busy" ? "busy" : "no_answer");
      } else {
        setDialState("ringing");
      }
      setQueueSize((q) => Math.max(0, q - 1));
      return;
    }

    // Demo mode — sometimes simulate no-answer so agents see auto-disposition
    const lead = DEMO_LEADS[Math.max(0, DEMO_LEADS.length - queueSize)] ?? DEMO_LEADS[0];
    if (queueSize <= 0 || !lead) return;
    setDialState("queued");
    setCurrentLead({ id: lead.id, name: lead.name, company: lead.company, phone: lead.phone, attempts: lead.attempts });
    window.setTimeout(() => {
      setDialState("dialing");
      window.setTimeout(() => {
        setDialState("ringing");
        const noAnswer = queueSize % 3 === 0;
        window.setTimeout(() => {
          setCallCount((c) => c + 1);
          if (noAnswer) {
            setFailedCount((c) => c + 1);
            setDialState("failed");
            notify("No answer — saved, next lead…", "info");
            window.setTimeout(() => {
              setDialState("idle");
              setCurrentLead(null);
              setQueueSize((q) => Math.max(0, q - 1));
            }, 600);
          } else {
            callAnsweredRef.current = true;
            setDialState("connected");
            setConnectedCount((c) => c + 1);
          }
        }, 2000);
      }, 1000);
    }, 500);
  };
  startQueueRef.current = startQueue;

  const hangup = () => {
    const callId = currentCallId;
    if (dialState === "connected") {
      // Answered call — agent must pick a real disposition (no auto no_answer).
      if (isLive && callId) {
        void fetch(`/api/telephony/test-call/${encodeURIComponent(callId)}/hangup`, {
          method: "POST",
        }).catch(() => undefined);
      }
      setDialState("connected");
      notify("Pick a disposition to continue", "info");
      return;
    }
    if (dialState === "ringing" || dialState === "dialing" || dialState === "queued") {
      if (isLive && callId) {
        void fetch(`/api/telephony/test-call/${encodeURIComponent(callId)}/hangup`, {
          method: "POST",
        }).catch(() => undefined);
        void autoWrapUnanswered(callId, "no_answer");
        return;
      }
      setDialState("failed");
      setFailedCount((c) => c + 1);
      window.setTimeout(() => {
        setDialState("idle");
        setCurrentLead(null);
        setCurrentCallId(null);
      }, 500);
    }
  };

  // handleDisposition defined above

  const fmtTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  const statusLabel =
    dialState === "idle" ? au.statusReady
      : dialState === "queued" ? au.statusQueued
        : dialState === "dialing" ? au.statusDialing
          : dialState === "ringing" ? au.statusRinging
            : dialState === "connected" ? au.statusConnected
              : au.statusFailed;

  const avatarClass =
    dialState === "connected" ? `${styles.avatar} ${styles.avatarConnected}`
      : dialState === "ringing" || dialState === "dialing" ? `${styles.avatar} ${styles.avatarRinging}`
        : styles.avatar;

  const visibleQueue = useMemo(() => {
    if (isLive) return queuePreview;
    const idx = Math.max(0, DEMO_LEADS.length - queueSize);
    return DEMO_LEADS.slice(idx, idx + Math.min(queueSize, 10)).map((l) => ({
      id: l.id, name: l.name, company: l.company, phone: l.phone, attempts: l.attempts,
    }));
  }, [isLive, queuePreview, queueSize]);

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{au.eyebrow}</p>
          <h1 className={shared.heroTitle}>{demo.pageAutodialer}</h1>
          <p className={shared.heroLead}>
            {dict.common.campaign}: <strong>{campaignName}</strong> · {dict.common.mode}:{" "}
            <strong>{modeLabel(selectedMode)}</strong>
          </p>
        </div>
        <div className={shared.heroActions}>
          {MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              className={selectedMode === mode ? shared.chipActive : shared.chip}
              onClick={() => setSelectedMode(mode)}
            >
              {modeLabel(mode)}
            </button>
          ))}
          <ModuleInfo
            buttonLabel={mi.button}
            closeLabel={mi.close}
            whoLabel={mi.whoUses}
            workflowLabel={mi.workflow}
            rulesLabel={mi.rules}
            content={mi.autodialer}
          />
        </div>
      </header>

      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}
      {telephonyHint ? <p className={shared.heroLead}>{telephonyHint}</p> : null}
      {sipHealthHint ? (
        <p className={shared.bannerLive} role="status">
          SIP: {sipHealthHint}
        </p>
      ) : null}
      {loading ? <p className={shared.heroLead}>{dict.common.loading}</p> : null}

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
            <span className={shared.statValue} style={{ color }}>{value}</span>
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
            {displayLead && (queueSize > 0 || dialState !== "idle") ? (
              <div className={styles.callCenter}>
                <div className={styles.cliRow}>
                  <span className={styles.cliNumber}>{dialerNumber}</span>
                  <span className={styles.cliBadge}>{au.cli}</span>
                </div>
                <div className={avatarClass}>
                  {dialState === "connected" ? "🔊" : dialState === "ringing" ? "📲" : "📞"}
                </div>
                <h2 className={styles.leadName}>{displayLead.name}</h2>
                <p className={styles.leadCompany}>{displayLead.company}</p>
                <p className={styles.leadPhone}>{displayLead.phone}</p>
                {dialState === "connected" && <div className={styles.timer}>{fmtTime(callSeconds)}</div>}
                <div className={styles.actions}>
                  {dialState === "idle" && (
                    <button type="button" className={`${styles.actionBig} ${styles.actionSuccess}`} onClick={() => void startQueue()}>
                      {au.startQueue} ({queueSize})
                    </button>
                  )}
                  {(dialState === "dialing" || dialState === "ringing") && (
                    <button type="button" className={`${styles.actionBig} ${styles.actionDanger}`} onClick={hangup}>
                      {dict.common.cancel}
                    </button>
                  )}
                  {dialState === "connected" && (
                    <>
                      <button type="button" className={`${styles.actionBig} ${styles.actionDanger}`} onClick={hangup}>
                        {demo.hangup}
                      </button>
                      <div className={styles.dispGrid}>
                        {[
                          { label: au.interested, code: "interested" },
                          { label: au.callback, code: "callback" },
                          { label: au.notInterested, code: "not_interested" },
                          { label: au.doNotCall, code: "do_not_call" },
                        ].map(({ label, code }) => (
                          <button
                            key={code}
                            type="button"
                            className={styles.dispBtn}
                            onClick={() => void handleDisposition(code, { autoNext: true })}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {dialState === "queued" && <p className={styles.statusMuted}>{au.waitingLead}</p>}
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
            <span className={styles.statusMuted}>({queueSize} {au.queueLeadsLabel})</span>
          </div>
          <div className={styles.queueList}>
            {visibleQueue.map((lead, idx) => {
              const active = idx === 0 && dialState !== "idle";
              return (
                <div key={lead.id} className={active ? `${styles.queueItem} ${styles.queueItemActive}` : styles.queueItem}>
                  <span className={active ? `${styles.queueNum} ${styles.queueNumActive}` : styles.queueNum}>{idx + 1}</span>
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
