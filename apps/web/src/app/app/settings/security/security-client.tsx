"use client";

import Link from "next/link";
import { useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "../settings.module.css";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";

type Props = { authMode: AuthMode };

export function SettingsSecurityClient({ authMode }: Props) {
  const dict = useDictionary();
  const p = dict.platform;
  const isLive = authMode === "real";
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function changePassword() {
    setMessage("");
    setError("");
    if (!isLive) {
      setMessage(p.demoProfileNote);
      return;
    }
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!res.ok) {
      setError(p.passwordChangeFailed);
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setMessage(p.passwordChanged);
  }

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>
            <Link href="/app/settings">Settings</Link> · Security
          </p>
          <h1 className={shared.heroTitle}>{p.changePassword}</h1>
          <p className={shared.heroLead}>Update your account password.</p>
        </div>
      </header>

      {!isLive ? <p className={styles.demoBanner}>{p.demoProfileNote}</p> : null}
      {message ? <p className={shared.bannerLive}>{message}</p> : null}
      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <section className={shared.panel}>
        <div className={shared.panelBody}>
          <div className={styles.profileForm}>
            <label className={styles.formLabel}>{p.currentPassword}</label>
            <input
              className={styles.formInput}
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <label className={styles.formLabel}>{p.newPassword}</label>
            <input
              className={styles.formInput}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <button type="button" className={shared.btnPrimary} onClick={() => void changePassword()}>
              {p.changePassword}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
