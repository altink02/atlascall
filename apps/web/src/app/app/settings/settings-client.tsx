"use client";

import Link from "next/link";
import shared from "@/components/module-page.module.css";
import styles from "./settings.module.css";
import { useDictionary } from "@/i18n/client-dict";

export function SettingsClient() {
  const dict = useDictionary();
  const sp = dict.settingsPage;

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
          <span className={shared.panelHeadTitle}>{sp.retentionTitle}</span>
        </div>
        <div className={shared.panelBody}>
          <p className={shared.heroLead}>{sp.retentionBody}</p>
        </div>
      </section>
    </div>
  );
}
