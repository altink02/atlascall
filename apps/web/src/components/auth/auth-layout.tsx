import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import type { Locale } from "@/i18n/config";
import { BrandWordmark } from "@/components/marketing/brand-wordmark";
import styles from "./auth-layout.module.css";

type Props = {
  locale: Locale;
  languageLabel: string;
  backLabel: string;
  eyebrow: string;
  infoTitle: string;
  infoLead: string;
  benefits: string[];
  infoFooter: string;
  children: React.ReactNode;
};

export function AuthLayout({
  locale,
  languageLabel,
  backLabel,
  eyebrow,
  infoTitle,
  infoLead,
  benefits,
  infoFooter,
  children,
}: Props) {
  return (
    <div className={styles.shell}>
      <aside className={styles.infoPanel}>
        <div className={styles.infoTop}>
          <Link href="/" className={styles.backLink}>
            ← {backLabel}
          </Link>
          <LanguageSwitcher locale={locale} label={languageLabel} />
        </div>
        <div className={styles.infoContent}>
          <p className={styles.infoEyebrow}>{eyebrow}</p>
          <h1 className={styles.infoTitle}>{infoTitle}</h1>
          <p className={styles.infoLead}>{infoLead}</p>
          <ul className={styles.benefitList}>
            {benefits.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
        <p className={styles.infoFooter}>{infoFooter}</p>
      </aside>

      <main className={styles.formPanel}>
        <div className={styles.mobileTop}>
          <Link href="/" className={styles.brand}>
            <BrandWordmark variant="compact" />
          </Link>
          <LanguageSwitcher locale={locale} label={languageLabel} />
        </div>
        <div className={styles.formCard}>{children}</div>
      </main>
    </div>
  );
}
