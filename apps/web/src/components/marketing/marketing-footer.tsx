import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import type { Locale } from "@/i18n/config";
import { SOCIAL_PROFILES } from "@/lib/social-profiles";
import { BrandWordmark } from "./brand-wordmark";
import styles from "./marketing-footer.module.css";

const PORTFOLIO_REPOSITORY_URL = "https://github.com/ulasmango-cmd/atlascall-portfolio";

type Props = {
  locale: Locale;
  languageLabel: string;
  tagline: string;
  supportEmail: string;
  supportLabel: string;
  systemStatus: string;
  login: string;
  register: string;
  socialLabel?: string;
};

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M4.98 3.5C4.98 4.88 3.86 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5zM.22 8.25h4.56V23H.22V8.25zM8.34 8.25h4.37v2.01h.06c.61-1.15 2.1-2.36 4.32-2.36 4.62 0 5.47 3.04 5.47 7V23h-4.56v-6.61c0-1.58-.03-3.61-2.2-3.61-2.2 0-2.54 1.72-2.54 3.5V23H8.34V8.25z"
      />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M18.244 2H21.5l-7.5 8.57L22.5 22h-6.59l-5.16-6.74L5.1 22H1.84l8.03-9.17L1.5 2h6.75l4.66 6.2L18.244 2zm-1.16 18h1.82L7.02 3.94H5.07L17.084 20z"
      />
    </svg>
  );
}

export function MarketingFooter({
  locale,
  languageLabel,
  tagline,
  supportEmail,
  supportLabel,
  systemStatus,
  login,
  register,
  socialLabel = "Follow ChezRelais AK",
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
          <nav className={styles.social} aria-label={socialLabel}>
            {SOCIAL_PROFILES.map((profile) => (
              <a
                key={profile.id}
                className={styles.socialLink}
                href={profile.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={profile.label}
              >
                {profile.id === "linkedin" ? <LinkedInIcon /> : <XIcon />}
              </a>
            ))}
            <a
              className={styles.socialLink}
              href={PORTFOLIO_REPOSITORY_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="AtlasCall GitHub portfolio"
            >
              GitHub
            </a>
          </nav>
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
