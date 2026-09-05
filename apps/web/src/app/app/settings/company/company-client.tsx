"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import shared from "@/components/module-page.module.css";
import styles from "../settings.module.css";
import type { AuthMode } from "@/auth/session-config";

type Props = { authMode: AuthMode };

export function SettingsCompanyClient({ authMode }: Props) {
  const isLive = authMode === "real";
  const [orgName, setOrgName] = useState("—");
  const [loading, setLoading] = useState(isLive);

  useEffect(() => {
    if (!isLive) {
      setOrgName("Demo Call Center Paris");
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        const me = json.data as { orgName?: string; organizationName?: string; orgId?: string };
        setOrgName(me.orgName ?? me.organizationName ?? me.orgId ?? "Organization");
      } finally {
        setLoading(false);
      }
    })();
  }, [isLive]);

  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>
            <Link href="/app/settings">Settings</Link> · Company
          </p>
          <h1 className={shared.heroTitle}>Company</h1>
          <p className={shared.heroLead}>Organization identity for this tenant.</p>
        </div>
      </header>

      <section className={shared.panel}>
        <div className={shared.panelBody}>
          {loading ? <p className={shared.heroLead}>Loading…</p> : null}
          {!loading ? (
            <div className={styles.profileForm}>
              <label className={styles.formLabel}>Organization name</label>
              <input className={styles.formInput} value={orgName} readOnly />
              <p className={styles.muted}>
                Rename is managed by your tenant admin / platform console.
              </p>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
