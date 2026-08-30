"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "./settings.module.css";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";

type Props = { authMode: AuthMode };

type Profile = {
  name: string;
  email: string;
  role: string;
};

export function SettingsClient({ authMode }: Props) {
  const dict = useDictionary();
  const sp = dict.settingsPage;
  const p = dict.platform;
  const isLive = authMode === "real";

  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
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

  const cards = [
    { title: sp.cardNumbers, desc: sp.cardNumbersDesc, href: "/app/numbers" },
    { title: sp.cardBilling, desc: sp.cardBillingDesc, href: "/app/billing" },
    { title: sp.cardCompliance, desc: sp.cardComplianceDesc, href: "/app/compliance" },
    { title: sp.cardIntegrations, desc: sp.cardIntegrationsDesc, href: "/app/admin/integrations" },
    { title: sp.cardUsers, desc: sp.cardUsersDesc, href: "/app/users" },
    { title: sp.cardRecordings, desc: sp.cardRecordingsDesc, href: "/app/recordings" },
  ];

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>{sp.eyebrow}</p>
          <h1 className={shared.heroTitle}>{sp.title}</h1>
          <p className={shared.heroLead}>{sp.lead}</p>
        </div>
      </header>

      {!isLive ? <p className={styles.demoBanner}>{p.demoProfileNote}</p> : null}
      {message ? <p className={shared.bannerLive}>{message}</p> : null}
      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <div className={styles.grid}>
        {cards.map(({ title, desc, href }) => (
          <Link key={href} href={href} className={styles.card}>
            <h2>{title}</h2>
            <p>{desc}</p>
            <span className={styles.cardLink}>{sp.open}</span>
          </Link>
        ))}
      </div>

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>{p.myProfile}</span>
        </div>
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

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>{p.changePassword}</span>
        </div>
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

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>{sp.retentionTitle}</span>
        </div>
        <div className={shared.panelBody}>
          <p className={shared.heroLead}>{sp.retentionBody}</p>
        </div>
      </section>
    </div>
  );
}
