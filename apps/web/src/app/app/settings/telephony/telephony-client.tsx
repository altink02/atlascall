"use client";

import Link from "next/link";
import shared from "@/components/module-page.module.css";
import styles from "../settings.module.css";

export function SettingsTelephonyClient() {
  return (
    <div className={shared.page}>
      <header className={shared.hero}>
        <div>
          <p className={shared.eyebrow}>
            <Link href="/app/settings">Settings</Link> · Telephony
          </p>
          <h1 className={shared.heroTitle}>Telephony defaults</h1>
          <p className={shared.heroLead}>
            Outbound SIP trunks, caller ID defaults, and test calls live under telephony integrations.
          </p>
        </div>
      </header>

      <div className={styles.grid}>
        <Link href="/app/integrations/telephony" className={styles.card}>
          <h2>Telephony integrations</h2>
          <p>List SIP providers and place a test outbound call.</p>
          <span className={styles.cardLink}>Open →</span>
        </Link>
        <Link href="/app/numbers" className={styles.card}>
          <h2>Numbers</h2>
          <p>Assign DIDs and manage outbound caller IDs for campaigns.</p>
          <span className={styles.cardLink}>Open →</span>
        </Link>
        <Link href="/app/admin/integrations" className={styles.card}>
          <h2>All integrations</h2>
          <p>Carriers, CRM, billing, and other provider catalogs.</p>
          <span className={styles.cardLink}>Open →</span>
        </Link>
      </div>

      <section className={shared.panel}>
        <div className={shared.panelHead}>
          <span className={shared.panelHeadTitle}>Defaults</span>
        </div>
        <div className={shared.panelBody}>
          <p className={shared.heroLead}>
            Use an enabled SIP integration as the outbound trunk. Caller ID must be an assigned DID
            on your organization. Test calls validate credentials without launching a campaign.
          </p>
        </div>
      </section>
    </div>
  );
}
