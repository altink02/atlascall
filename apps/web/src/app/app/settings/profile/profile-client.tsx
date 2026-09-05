"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "../settings.module.css";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";

type Props = { authMode: AuthMode };

type Profile = { name: string; email: string; role: string };

export function SettingsProfileClient({ authMode }: Props) {
  const dict = useDictionary();
  const p = dict.platform;
  const isLive = authMode === "real";
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLive) return;
    void (async () => {
      const res = await fetch("/api/auth/me");
      if (!res.ok) return;
      const json = await res.json();
      const me = json.data as Profile;
      setProfile(me);
      setProfileName(me.name);
      setProfileEmail(me.email);
    })();
  }, [isLive]);

  async function saveProfile() {
    setMessage("");
    setError("");
    if (!isLive) {
      setMessage(p.demoProfileNote);
      return;
    }
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: profileName, email: profileEmail }),
    });
    if (!res.ok) {
      setError(p.updateFailed);
      return;
    }
    setMessage(p.profileSaved);
  }

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>
            <Link href="/app/settings">Settings</Link> · Profile
          </p>
          <h1 className={shared.heroTitle}>{p.myProfile}</h1>
          <p className={shared.heroLead}>Update your display name and email.</p>
        </div>
      </header>

      {!isLive ? <p className={styles.demoBanner}>{p.demoProfileNote}</p> : null}
      {message ? <p className={shared.bannerLive}>{message}</p> : null}
      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <section className={shared.panel}>
        <div className={shared.panelBody}>
          <div className={styles.profileForm}>
            <label className={styles.formLabel}>{dict.usersPage.colName}</label>
            <input
              className={styles.formInput}
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
            />
            <label className={styles.formLabel}>{dict.usersPage.colEmail}</label>
            <input
              className={styles.formInput}
              type="email"
              value={profileEmail}
              onChange={(e) => setProfileEmail(e.target.value)}
            />
            {profile ? (
              <p className={styles.muted}>
                {p.roleLabel}: {profile.role}
              </p>
            ) : null}
            <button type="button" className={shared.btnPrimary} onClick={() => void saveProfile()}>
              {dict.common.save}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
