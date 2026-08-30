import Link from "next/link";
import { DEFAULT_PLANS } from "@atlascall/billing";
import { MarketingNav } from "@/components/marketing-nav";
import { LanguageSwitcher } from "@/components/language-switcher";
import { formatMoney, formatNumber, getDictionary, getLocale, t } from "@/i18n/get-dictionary";
import styles from "./page.module.css";

const visiblePlans = DEFAULT_PLANS.filter((p) => p.code !== "enterprise");

export default async function HomePage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  const features = [
    { title: dict.home.featureAgentTitle, body: dict.home.featureAgentBody },
    { title: dict.home.featureDialerTitle, body: dict.home.featureDialerBody },
    { title: dict.home.featureNumbersTitle, body: dict.home.featureNumbersBody },
    { title: dict.home.featureComplianceTitle, body: dict.home.featureComplianceBody },
    { title: dict.home.featureCrmTitle, body: dict.home.featureCrmBody },
    { title: dict.home.featureSupervisionTitle, body: dict.home.featureSupervisionBody },
  ];

  return (
    <div className={styles.page}>
      <MarketingNav
        brand={dict.brand}
        locale={locale}
        languageLabel={dict.language}
        features={dict.nav.features}
        application={dict.nav.application}
        pricing={dict.nav.pricing}
        tutorial={dict.home.tutorialTitle}
        faq={dict.home.faqTitle}
        status={dict.nav.status}
        openApp={dict.common.tryDemo}
        login={dict.login.submit}
        register={dict.signup.createAccount}
        menu={dict.common.menu}
        close={dict.common.close}
      />

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <p className={styles.heroEyebrow}>{dict.home.eyebrow}</p>
          <h1 className={styles.heroTitle}>{dict.home.tagline}</h1>
          <p className={styles.heroSubtitle}>{dict.home.fineprint}</p>
          <div className={styles.heroCtas}>
            <Link href="/api/demo/enter" className={styles.btnPrimary}>
              {dict.home.ctaDemo}
            </Link>
            <Link href="/signup" className={styles.btnSecondary}>
              {dict.home.ctaRegister}
            </Link>
            <Link href="/login" className={styles.btnGhost}>
              {dict.login.submit}
            </Link>
          </div>
        </div>
      </section>

      <section id="tutorial" className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>{dict.home.tutorialTitle}</h2>
          <p>{dict.home.tutorialLead}</p>
        </div>
        <ol className={styles.stepsList}>
          {dict.home.tutorialSteps.map((step, i) => (
            <li key={step.title} className={styles.stepItem}>
              <span className={styles.stepNum}>{i + 1}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="features" className={styles.sectionAlt}>
        <div className={styles.sectionHeader}>
          <h2>{dict.home.featuresTitle}</h2>
          <p>{dict.home.featuresLead}</p>
        </div>
        <div className={styles.featuresGrid}>
          {features.map(({ title, body }) => (
            <article key={title} className={styles.featureCard}>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="demo" className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>{dict.nav.application}</h2>
          <p>{dict.common.demoBanner}</p>
        </div>
        <Link href="/api/demo/enter" className={styles.demoBanner}>
          {dict.common.tryDemo} →
        </Link>
      </section>

      <section id="pricing" className={styles.sectionAlt}>
        <div className={styles.sectionHeader}>
          <h2>{dict.home.pricingTitle}</h2>
          <p>{dict.home.pricingLead}</p>
        </div>
        <div className={styles.pricingGrid}>
          {visiblePlans.map((plan) => (
            <article key={plan.code} className={plan.code === "growth" ? `${styles.priceCard} ${styles.priceCardFeatured}` : styles.priceCard}>
              <h3>{plan.name}</h3>
              <div className={styles.priceTag}>
                <span className={styles.priceValue}>{formatMoney(plan.priceCents, locale)}</span>
                <span className={styles.pricePer}>{dict.common.perMonth}</span>
              </div>
              <ul className={styles.priceFeatures}>
                <li>{plan.includedSeats} {dict.common.agents}</li>
                <li>{plan.includedDids} {dict.common.numbers}</li>
                <li>{formatNumber(plan.includedMinutes, locale)} {dict.common.minutes}</li>
              </ul>
              <Link href={`/signup?plan=${plan.code}`} className={plan.code === "growth" ? styles.btnPrimary : styles.btnOutline}>
                {t(dict, "home.choosePlan", { plan: plan.name })}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section id="faq" className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>{dict.home.faqTitle}</h2>
          <p>{dict.home.faqLead}</p>
        </div>
        <div className={styles.faqList}>
          {dict.home.faqItems.map((item) => (
            <details key={item.q} className={styles.faqItem}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className={styles.ctaSection}>
        <h2>{dict.home.ctaTitle}</h2>
        <p>{dict.home.ctaLead}</p>
        <div className={styles.heroCtas}>
          <Link href="/api/demo/enter" className={styles.btnPrimary}>{dict.home.ctaDemo}</Link>
          <Link href="/signup" className={styles.btnSecondary}>{dict.home.ctaRegister}</Link>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerLeft}>
          <span className={styles.footerLogo}>{dict.brand}</span>
          <span className={styles.footerTagline}>{dict.meta.description}</span>
        </div>
        <div className={styles.footerLinks}>
          <Link href="/health">{dict.home.systemStatus}</Link>
          <Link href="/login">{dict.login.submit}</Link>
          <Link href="/signup">{dict.signup.createAccount}</Link>
          <LanguageSwitcher locale={locale} label={dict.language} />
        </div>
      </footer>
    </div>
  );
}
