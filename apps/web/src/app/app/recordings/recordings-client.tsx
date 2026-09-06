"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useDictionary } from "@/i18n/client-dict";
import shared from "@/components/module-page.module.css";
import { ModulePageHeader } from "@/components/module-page-header";
import { ModuleInfo } from "@/components/module-info";
import { DEMO_RECORDINGS, type DemoRecording } from "@/demo/seed";
import styles from "./recordings.module.css";
import type { AuthMode } from "@/auth/session-config";
import { proxyJson, type ApiRecording } from "@/lib/live-api";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatWhen(iso: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function isExpiringSoon(retainedUntil: string): boolean {
  const expiry = new Date(retainedUntil);
  const threshold = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  return expiry <= threshold;
}

function formatTotalDuration(recordings: DemoRecording[]): string {
  const totalSec = recordings.reduce((s, r) => s + r.durationSec, 0);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

// Estimate ~1 MB per 60 seconds of audio
function estimateStorageGB(recordings: DemoRecording[]): string {
  const mb = recordings.reduce((s, r) => s + (r.durationSec / 60) * 1, 0);
  if (mb >= 1000) return `${(mb / 1000).toFixed(2)} GB`;
  return `${mb.toFixed(0)} MB`;
}

// ─── Component ────────────────────────────────────────────────────────────────

type Props = { locale: string; authMode?: AuthMode };

export function RecordingsClient({ locale, authMode = "demo" }: Props) {
  const dict = useDictionary();
  const rp = dict.recordingsPage;
  const demo = dict.demo;
  const mi = dict.moduleInfo;
  const isLive = authMode === "real";
  const [recordings, setRecordings] = useState<DemoRecording[]>(isLive ? [] : DEMO_RECORDINGS);
  const [loading, setLoading] = useState(isLive);
  const [search, setSearch] = useState("");
  const [campaignFilter, setCampaignFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selected, setSelected] = useState<DemoRecording | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<DemoRecording | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const load = useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    const qs = new URLSearchParams();
    if (dateFrom) qs.set("from", dateFrom);
    if (dateTo) qs.set("to", dateTo);
    const res = await proxyJson<ApiRecording[]>(`recordings?${qs.toString()}`);
    if (res.ok && res.data) {
      setRecordings(
        res.data.map((r) => ({
          id: r.id,
          callId: r.callId,
          agentName: r.agentName ?? "—",
          leadName: r.leadName ?? "—",
          campaignName: r.campaignName ?? "—",
          durationSec: r.durationSec,
          when: r.createdAt,
          retainedUntil: r.retainedUntil ?? new Date(Date.now() + 30 * 86400000).toISOString(),
          hasAudio: Boolean(r.hasAudio),
          audioStatus: r.hasAudio ? "available" : "UNAVAILABLE",
          // LIVE: never invent a stream URL when audio is missing.
          playUrl: r.hasAudio && r.playbackUrl ? r.playbackUrl : "",
        })),
      );
    }
    setLoading(false);
  }, [isLive, dateFrom, dateTo]);

  useEffect(() => {
    void load();
  }, [load]);

  // ─── Unique campaigns for filter ──────────────────────────────────────────

  const campaignOptions = useMemo(() => {
    const names = [...new Set(recordings.map((r) => r.campaignName))];
    return ["all", ...names];
  }, [recordings]);

  // ─── Filtered list ────────────────────────────────────────────────────────

  const visible = useMemo(() => {
    return recordings.filter((r) => {
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        r.agentName.toLowerCase().includes(q) ||
        r.leadName.toLowerCase().includes(q) ||
        r.campaignName.toLowerCase().includes(q);
      const matchCampaign =
        campaignFilter === "all" || r.campaignName === campaignFilter;
      const matchFrom =
        !dateFrom || new Date(r.when) >= new Date(dateFrom);
      const matchTo =
        !dateTo || new Date(r.when) <= new Date(dateTo + "T23:59:59");
      return matchSearch && matchCampaign && matchFrom && matchTo;
    });
  }, [recordings, search, campaignFilter, dateFrom, dateTo]);

  // ─── Stats ────────────────────────────────────────────────────────────────

  const totalCount = recordings.length;
  const totalDuration = formatTotalDuration(recordings);
  const storageUsed = estimateStorageGB(recordings);
  const expiringSoonCount = recordings.filter((r) =>
    isExpiringSoon(r.retainedUntil)
  ).length;

  // Storage percentage (cap at 100%)
  const storagePercent = Math.min(
    (recordings.reduce((s, r) => s + r.durationSec, 0) / (10 * 3600)) * 100,
    100
  );
  const storageColorClass =
    storagePercent > 85
      ? styles.warnRed
      : storagePercent > 70
        ? styles.warnYellow
        : "";

  // ─── Audio handlers ───────────────────────────────────────────────────────

  function canPlay(rec: DemoRecording) {
    if (isLive) return Boolean(rec.hasAudio && rec.playUrl);
    return Boolean(rec.playUrl);
  }

  function handleSelect(rec: DemoRecording) {
    if (!canPlay(rec)) {
      setSelected(rec);
      setPlaying(false);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      return;
    }
    if (selected?.id === rec.id) {
      // Deselect
      setSelected(null);
      setPlaying(false);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    } else {
      setSelected(rec);
      setPlaying(false);
      setCurrentTime(0);
      if (audioRef.current) {
        audioRef.current.pause();
      }
    }
  }

  function handlePlayPause() {
    if (!audioRef.current || !selected || !canPlay(selected)) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play().catch(() => setPlaying(false));
      setPlaying(true);
    }
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    if (!audioRef.current) return;
    const t = Number(e.target.value);
    audioRef.current.currentTime = t;
    setCurrentTime(t);
  }

  function handleVolumeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = Number(e.target.value);
    setVolume(v);
    if (audioRef.current) audioRef.current.volume = v;
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setRecordings((prev) => prev.filter((r) => r.id !== deleteTarget.id));
    if (selected?.id === deleteTarget.id) {
      setSelected(null);
      setPlaying(false);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    }
    setDeleteTarget(null);
  }

  function handleDownload(rec: DemoRecording) {
    if (!canPlay(rec)) return;
    const a = document.createElement("a");
    a.href = rec.playUrl;
    a.download = `recording-${rec.callId}.wav`;
    a.click();
  }

  // ─── Audio element (mounted when a recording is selected) ─────────────────

  useEffect(() => {
    if (!selected || !canPlay(selected)) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      return;
    }
    const audio = new Audio(selected.playUrl);
    audio.volume = volume;

    audio.addEventListener("timeupdate", () => setCurrentTime(audio.currentTime));
    audio.addEventListener("loadedmetadata", () => setDuration(audio.duration));
    audio.addEventListener("ended", () => setPlaying(false));
    audio.addEventListener("play", () => setPlaying(true));
    audio.addEventListener("pause", () => setPlaying(false));

    audioRef.current = audio;
    return () => {
      audio.pause();
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, selected?.playUrl, selected?.hasAudio]);

  return (
    <div className={shared.page}>
      <ModulePageHeader
        eyebrow={dict.nav.recordings}
        title={dict.recordingsPage.title ?? demo.pageRecordings}
        lead={dict.recordingsPage.lead ?? demo.pageRecordingsLead}
        actions={
          <ModuleInfo
            buttonLabel={mi.button}
            closeLabel={mi.close}
            whoLabel={mi.whoUses}
            workflowLabel={mi.workflow}
            rulesLabel={mi.rules}
            content={mi.recordings}
          />
        }
      />

      {isLive ? <p className={shared.bannerLive}>{dict.callbacksPage.liveBanner}</p> : null}
      {isLive ? (
        <p className={shared.heroLead}>
          Playback only when a real audio file exists. Missing files show as UNAVAILABLE — no silent placeholders.
        </p>
      ) : null}
      {loading ? <p className={shared.heroLead}>{dict.common.loading}</p> : null}

      {/* ── Toolbar ─────────────────────────────────────────────────────── */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarSearch}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            placeholder={rp.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={rp.searchPlaceholder}
          />
        </div>

        <div className={styles.filterGroup}>
          <label htmlFor="campaign-filter">Campaign</label>
          <select
            id="campaign-filter"
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
          >
            <option value="all">All campaigns</option>
            {campaignOptions
              .filter((c) => c !== "all")
              .map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
          </select>
        </div>

        <div className={styles.dateRange}>
          <label htmlFor="date-from">From</label>
          <input
            id="date-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <label htmlFor="date-to">to</label>
          <input
            id="date-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>
      </div>

      {/* ── Stats row ───────────────────────────────────────────────────── */}
      <div className={shared.statsRow}>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{totalCount}</span>
          <span className={shared.statLabel}>{rp.statTotal}</span>
        </article>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{totalDuration}</span>
          <span className={shared.statLabel}>{rp.statDuration}</span>
        </article>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{storageUsed}</span>
          <span className={shared.statLabel}>{rp.statStorage}</span>
        </article>
        <article className={shared.statCard}>
          <span className={shared.statValue}>{expiringSoonCount}</span>
          <span className={shared.statLabel}>{rp.statExpiring}</span>
        </article>
      </div>

      {/* ── Storage bar ─────────────────────────────────────────────────── */}
      <div className={styles.storagePanel}>
        <h3>Storage Usage</h3>
        <div className={styles.storageMeta}>
          <span>
            <strong>{storageUsed}</strong> used of ~10 GB allocated
          </span>
          <span>{storagePercent.toFixed(1)}%</span>
        </div>
        <div className={styles.storageBarTrack}>
          <div
            className={`${styles.storageBarFill} ${storageColorClass}`}
            style={{ width: `${storagePercent}%` }}
          />
        </div>
        <p className={styles.retentionInfo}>
          Retention policy:{" "}
          <strong>90 days</strong> (auto-purge by worker). Configure in{" "}
          <Link href="/app/settings">Settings</Link>.
        </p>
      </div>

      {/* ── Audio player bar ─────────────────────────────────────────────── */}
      {selected && (
        <div className={styles.playerBar}>
          <div className={styles.playerMeta}>
            <strong>{selected.leadName}</strong>
            <span>·</span>
            <span>{selected.agentName}</span>
            <span>·</span>
            <span>{selected.campaignName}</span>
            {canPlay(selected) ? (
              <span className={styles.dispositionBadge}>answered</span>
            ) : (
              <span className={styles.unavailableBadge}>UNAVAILABLE</span>
            )}
          </div>
          {canPlay(selected) ? (
          <div className={styles.playerControls}>
            <button
              type="button"
              className={styles.playerPlayBtn}
              onClick={handlePlayPause}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? "⏸" : "▶"}
            </button>
            <input
              type="range"
              className={styles.playerSeek}
              min={0}
              max={duration || selected.durationSec}
              value={currentTime}
              onChange={handleSeek}
              aria-label="Seek"
            />
            <span className={styles.playerTime}>
              {formatDuration(Math.floor(currentTime))} /{" "}
              {formatDuration(selected.durationSec)}
            </span>
            <div className={styles.playerVolume}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={handleVolumeChange}
                aria-label="Volume"
              />
            </div>
          </div>
          ) : (
            <p className={styles.unavailableHint}>
              Audio file missing — provider recording ingest is not configured.
            </p>
          )}
        </div>
      )}

      {/* ── Table ───────────────────────────────────────────────────────── */}
      {visible.length === 0 ? (
        <div className={styles.emptyState}>
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
            style={{ color: "var(--muted)" }}
          >
            <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
            <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3v5z" />
            <line x1="3" y1="19" x2="3" y2="23" />
            <line x1="3" y1="19" x2="3" y2="23" />
          </svg>
          <p>No recordings match your filters.</p>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>When</th>
                <th>Agent</th>
                <th>Lead</th>
                <th>Campaign</th>
                <th>Duration</th>
                <th>Retain Until</th>
                <th>Audio</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const isActive = selected?.id === r.id;
                const expiring = isExpiringSoon(r.retainedUntil);
                return (
                  <tr
                    key={r.id}
                    className={isActive ? styles.rowActive : undefined}
                  >
                    <td className={styles.datetime}>
                      {formatWhen(r.when, locale)}
                    </td>
                    <td>{r.agentName}</td>
                    <td>{r.leadName}</td>
                    <td className={styles.campaignCell} title={r.campaignName}>
                      {r.campaignName}
                    </td>
                    <td className={styles.duration}>
                      {formatDuration(r.durationSec)}
                    </td>
                    <td>
                      <span
                        className={`${styles.expiry} ${expiring ? styles.expirySoon : ""}`}
                      >
                        {formatDate(r.retainedUntil)}
                        {expiring ? " ⚠" : ""}
                      </span>
                    </td>
                    <td>
                      {canPlay(r) ? (
                        <span className={styles.audioOk}>Available</span>
                      ) : (
                        <span className={styles.unavailableBadge}>UNAVAILABLE</span>
                      )}
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        <button
                          type="button"
                          className={`${styles.iconBtn} ${styles.playBtn} ${isActive && playing ? styles.playing : ""}`}
                          onClick={() => handleSelect(r)}
                          title={
                            !canPlay(r)
                              ? "Audio unavailable"
                              : isActive && playing
                                ? "Pause"
                                : "Play"
                          }
                          aria-pressed={isActive}
                          disabled={isLive && !canPlay(r)}
                        >
                          {isActive && playing ? "⏸" : "▶"}
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => handleDownload(r)}
                          title={canPlay(r) ? "Download" : "Audio unavailable"}
                          disabled={!canPlay(r)}
                        >
                          ⬇
                        </button>
                        <button
                          type="button"
                          className={`${styles.iconBtn} ${styles.deleteBtn}`}
                          onClick={() => setDeleteTarget(r)}
                          title="Delete"
                        >
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Delete confirmation modal ───────────────────────────────────── */}
      {deleteTarget && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-title"
        >
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2 id="delete-title">Delete Recording?</h2>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setDeleteTarget(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              <p>
                Delete the recording for{" "}
                <strong>{deleteTarget.leadName}</strong> with{" "}
                <strong>{deleteTarget.agentName}</strong>?
              </p>
              <p style={{ color: "var(--muted)", fontSize: "0.88rem" }}>
                This action cannot be undone. The call recording will be
                permanently removed from storage.
              </p>
            </div>
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.btnDanger}
                onClick={handleDeleteConfirm}
              >
                🗑 Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
