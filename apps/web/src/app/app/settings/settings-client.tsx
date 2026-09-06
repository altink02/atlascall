"use client";

import Link from "next/link";
import shared from "@/components/module-page.module.css";
import styles from "./settings.module.css";
import { useDictionary } from "@/i18n/client-dict";
import type { AuthMode } from "@/auth/session-config";

type Props = {
  authMode: AuthMode;
  basePath: "/app" | "/demo/app";
};

export function SettingsClient({ authMode, basePath }: Props) {
  const dict = useDictionary();
  const sp = dict.settingsPage;
  const isLive = authMode === "real";

  const hubCards = [
    { title: "Profile", desc: "Name, email, and role", href: `${basePath}/settings/profile` },
    { title: "Security", desc: "Change password", href: `${basePath}/settings/security` },
    { title: "Notifications", desc: "In-app notification preferences", href: `${basePath}/settings/notifications` },
    { title: "Company", desc: "Organization name and defaults", href: `${basePath}/settings/company` },
    { title: "Telephony", desc: "SIP trunks and outbound defaults", href: `${basePath}/integrations/telephony` },
    { title: "Doctor", desc: "Mic, speakers, API, and SIP trunk checks", href: `${basePath}/doctor` },
    { title: "Developer", desc: "API keys and event webhooks", href: `${basePath}/settings/developer` },
  ];

  const cards = [
    { title: sp.cardNumbers, desc: sp.cardNumbersDesc, href: `${basePath}/numbers` },
    { title: sp.cardBilling, desc: sp.cardBillingDesc, href: `${basePath}/billing` },
    { title: sp.cardCompliance, desc: sp.cardComplianceDesc, href: `${basePath}/compliance` },
    { title: sp.cardIntegrations, desc: sp.cardIntegrationsDesc, href: `${basePath}/integrations/telephony` },
    { title: sp.cardUsers, desc: sp.cardUsersDesc, href: `${basePath}/users` },
    { title: sp.cardRecordings, desc: sp.cardRecordingsDesc, href: `${basePath}/recordings` },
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

      {!isLive ? <p className={styles.demoBanner}>{dict.platform.demoProfileNote}</p> : null}

      <div className={styles.grid}>
        {hubCards.map(({ title, desc, href }) => (
          <Link key={href} href={href} className={styles.card}>
            <h2>{title}</h2>
            <p>{desc}</p>
            <span className={styles.cardLink}>{sp.open}</span>
          </Link>
        ))}
      </div>

      <div className={styles.grid} style={{ marginTop: "0.5rem" }}>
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
