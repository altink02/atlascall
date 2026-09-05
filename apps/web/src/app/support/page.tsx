import Link from "next/link";
import { MarketingNav } from "@/components/marketing-nav";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { BrandLogo } from "@/components/marketing/brand-logo";
import { getDictionary, getLocale } from "@/i18n/get-dictionary";
import styles from "./support.module.css";

export default async function PublicSupportPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const s = dict.publicSupport;

  return (
    <div className={styles.page}>
      <MarketingNav
        locale={locale}
        languageLabel={dict.language}
        features={dict.nav.features}
        application={dict.nav.application}
        pricing={dict.nav.pricing}
        tutorial={dict.home.tutorialTitle}
        faq={dict.home.faqTitle}
        support={dict.nav.support}
        status={dict.nav.status}
        openApp={dict.common.tryDemo}
        login={dict.login.submit}
        register={dict.signup.createAccount}
        menu={dict.common.menu}
        close={dict.common.close}
      />

      <main className={styles.main}>
        <div className={styles.hero}>
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroIcon}>
            <BrandLogo size="lg" />
          </div>
          <p className={styles.eyebrow}>{s.eyebrow}</p>
          <h1 className={styles.title}>{s.title}</h1>
          <p className={styles.lead}>{s.lead}</p>
        </div>

        <div className={styles.grid}>
          <section className={styles.cardHighlight}>
            <p className={styles.cardTitle}>{s.emailLabel}</p>
            <a className={styles.emailLink} href={`mailto:${s.email}`}>
              {s.email}
            </a>
            <p className={styles.emailHint}>{s.emailHint}</p>
          </section>

          <section className={styles.card}>
            <p className={styles.cardTitle}>{s.hoursTitle}</p>
            <p className={styles.hours}>{s.hours}</p>
          </section>

          <section className={`${styles.card} ${styles.cardWide}`}>
            <p className={styles.cardTitle}>{s.topicsTitle}</p>
            <ul className={styles.topics}>
              {s.topics.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
          </section>
        </div>

        <div className={styles.actions}>
          <Link href="/login" className={styles.btnPrimary}>{s.loginCta}</Link>
          <Link href="/api/demo/enter" className={styles.btnSecondary}>{s.demoCta}</Link>
          <Link href="/" className={styles.btnGhost}>{s.homeCta}</Link>
          <Link href="/health" className={styles.btnGhost}>{s.statusCta}</Link>
        </div>
      </main>

      <MarketingFooter
        locale={locale}
        languageLabel={dict.language}
        tagline={dict.brandTagline}
        supportEmail={dict.home.supportEmail}
        supportLabel={dict.nav.support}
        systemStatus={dict.home.systemStatus}
        login={dict.login.submit}
        register={dict.signup.createAccount}
        socialLabel={dict.home.socialFollow}
      />
    </div>
  );
}
