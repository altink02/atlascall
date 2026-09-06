"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "../settings.module.css";
import type { AuthMode } from "@/auth/session-config";

type Props = { authMode: AuthMode };

type Prefs = {
  callbacks: boolean;
  campaignAlerts: boolean;
  supportReplies: boolean;
  billingAlerts: boolean;
  quotaAlerts: boolean;
  importAlerts: boolean;
  systemAlerts: boolean;
};

const DEFAULTS: Prefs = {
  callbacks: true,
  campaignAlerts: true,
  supportReplies: true,
  billingAlerts: true,
  quotaAlerts: true,
  importAlerts: true,
  systemAlerts: true,
};

const LABELS: Array<[keyof Prefs, string]> = [
  ["callbacks", "Callback reminders"],
  ["campaignAlerts", "Campaign state changes"],
  ["supportReplies", "Support ticket replies"],
  ["billingAlerts", "Low wallet balance"],
  ["quotaAlerts", "Quota warnings"],
  ["importAlerts", "Lead import results"],
  ["systemAlerts", "System / webhook failures"],
];

export function SettingsNotificationsClient({ authMode }: Props) {
  const isLive = authMode === "real";
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(isLive);

  const load = useCallback(async () => {
    if (!isLive) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/proxy/notifications/preferences", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load preferences");
      setPrefs({ ...DEFAULTS, ...(json.data ?? {}) });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load preferences");
    } finally {
      setLoading(false);
    }
  }, [isLive]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(key: keyof Prefs) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setSaved(false);
    if (!isLive) {
      setSaved(true);
      return;
    }
    try {
      const res = await fetch("/api/proxy/notifications/preferences", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Save failed");
      setPrefs({ ...DEFAULTS, ...(json.data ?? next) });
      setSaved(true);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
      await load();
    }
  }

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>
            <Link href="/app/settings">Settings</Link> · Notifications
          </p>
          <h1 className={shared.heroTitle}>Notifications</h1>
          <p className={shared.heroLead}>
            In-app alert preferences
            {isLive ? " (saved on the server and enforced when creating alerts)" : " (demo — not persisted)"}.
          </p>
        </div>
      </header>

      {loading ? <p className={shared.heroLead}>Loading…</p> : null}
      {saved ? <p className={shared.bannerLive}>Preferences saved.</p> : null}
      {error ? <p className={shared.bannerLive}>{error}</p> : null}

      <section className={shared.panel}>
        <div className={shared.panelBody}>
          <div className={styles.profileForm}>
            {LABELS.map(([key, label]) => (
              <label key={key} style={{ display: "flex", gap: "0.65rem", alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  disabled={loading}
                  onChange={() => void toggle(key)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
