import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import type { Locale } from "@/i18n/config";
import { BrandWordmark } from "./brand-wordmark";
import styles from "./marketing-footer.module.css";

type Props = {
  locale: Locale;
  languageLabel: string;
  tagline: string;
  supportEmail: string;
  supportLabel: string;
  systemStatus: string;
  login: string;
  register: string;
};

export function MarketingFooter({
  locale,
  languageLabel,
  tagline,
  supportEmail,
  supportLabel,
  systemStatus,
  login,
  register,
}: Props) {
  return (
    <footer className={styles.footer}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.inner}>
        <div className={styles.brandBlock}>
          <BrandWordmark variant="footer" />
          <p className={styles.tagline}>{tagline}</p>
          <a className={styles.email} href={`mailto:${supportEmail}`}>
            <span className={styles.emailIcon} aria-hidden="true">✉</span>
            {supportEmail}
          </a>
        </div>
        <nav className={styles.links} aria-label="Footer">
          <Link href="/support">{supportLabel}</Link>
          <Link href="/health">{systemStatus}</Link>
          <Link href="/login">{login}</Link>
          <Link href="/signup">{register}</Link>
          <LanguageSwitcher locale={locale} label={languageLabel} />
        </nav>
      </div>
    </footer>
  );
}
