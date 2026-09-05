"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "../settings.module.css";
import type { AuthMode } from "@/auth/session-config";

type Props = { authMode: AuthMode };

const STORAGE_KEY = "atlascall.settings.notifications";

type Prefs = {
  callbacks: boolean;
  campaignAlerts: boolean;
  supportReplies: boolean;
};

const DEFAULTS: Prefs = {
  callbacks: true,
  campaignAlerts: true,
  supportReplies: true,
};

export function SettingsNotificationsClient({ authMode }: Props) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setPrefs({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {
      /* ignore */
    }
  }, []);

  function toggle(key: keyof Prefs) {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSaved(true);
      return next;
    });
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
            Prefer in-app alerts. Preferences are stored locally
            {authMode === "real" ? "" : " (demo)"}.
          </p>
        </div>
      </header>

      {saved ? <p className={shared.bannerLive}>Preferences saved.</p> : null}

      <section className={shared.panel}>
        <div className={shared.panelBody}>
          <div className={styles.profileForm}>
            {(
              [
                ["callbacks", "Callback reminders"],
                ["campaignAlerts", "Campaign state changes"],
                ["supportReplies", "Support ticket replies"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} style={{ display: "flex", gap: "0.65rem", alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={() => toggle(key)}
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
