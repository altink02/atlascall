"use client";

import Link from "next/link";
import shared from "@/components/module-page.module.css";
import styles from "../settings.module.css";
import type { AuthMode } from "@/auth/session-config";

type Props = {
  basePath: "/app" | "/demo/app";
  authMode?: AuthMode;
};

/** Kept for any leftover imports; page redirects to integrations/telephony. */
export function SettingsTelephonyClient({ basePath }: Props) {
  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>
            <Link href={`${basePath}/settings`}>Settings</Link> · Telephony
          </p>
          <h1 className={shared.heroTitle}>Telephony defaults</h1>
          <p className={shared.heroLead}>
            Outbound SIP trunks, caller ID defaults, and test calls live under telephony integrations.
          </p>
        </div>
      </header>

      <div className={styles.grid}>
        <Link href={`${basePath}/integrations/telephony`} className={styles.card}>
          <h2>Telephony integrations</h2>
          <p>List SIP providers and place a test outbound call.</p>
          <span className={styles.cardLink}>Open →</span>
        </Link>
        <Link href={`${basePath}/numbers`} className={styles.card}>
          <h2>Numbers</h2>
          <p>Assign DIDs and manage outbound caller IDs for campaigns.</p>
          <span className={styles.cardLink}>Open →</span>
        </Link>
        <Link href={`${basePath}/admin/integrations`} className={styles.card}>
          <h2>All integrations</h2>
          <p>Carriers, CRM, billing, and other provider catalogs.</p>
          <span className={styles.cardLink}>Open →</span>
        </Link>
      </div>
    </div>
  );
}
