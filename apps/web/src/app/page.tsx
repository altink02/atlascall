import Link from "next/link";
import { DEFAULT_PLANS } from "@atlascall/billing";
import { LanguageSwitcher } from "@/components/language-switcher";
import {
  formatMoney,
  formatNumber,
  getDictionary,
  getLocale,
  t,
} from "@/i18n/get-dictionary";
import styles from "./page.module.css";

const visiblePlans = DEFAULT_PLANS.filter((p) => p.code !== "enterprise");

export default async function HomePage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  const features = [
    [dict.home.featureAgentTitle, dict.home.featureAgentBody],
    [dict.home.featureDialerTitle, dict.home.featureDialerBody],
    [dict.home.featureNumbersTitle, dict.home.featureNumbersBody],
    [dict.home.featureComplianceTitle, dict.home.featureComplianceBody],
    [dict.home.featureCrmTitle, dict.home.featureCrmBody],
    [dict.home.featureSupervisionTitle, dict.home.featureSupervisionBody],
  ] as const;

  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Link href="/" className={styles.logo}>
          {dict.brand}
        </Link>
        <nav className={styles.navLinks} aria-label={dict.nav.primary}>
          <a href="#features">{dict.nav.features}</a>
          <a href="#pricing">{dict.nav.pricing}</a>
          <a href="#numbers">{dict.nav.numbers}</a>
          <Link href="/health">{dict.nav.status}</Link>
          <LanguageSwitcher locale={locale} label={dict.language} />
          <Link href="/app" className={styles.navCta}>
            {dict.nav.openApp}
          </Link>
        </nav>
      </header>

      <main>
        <section className={styles.hero}>
          <p className={styles.eyebrow}>{dict.home.eyebrow}</p>
          <h1 className={styles.brand}>{dict.brand}</h1>
          <p className={styles.tagline}>{dict.home.tagline}</p>
          <div className={styles.ctaRow}>
            <Link href="/app/autodialer" className={styles.primary}>
              {dict.common.tryDemo}
            </Link>
            <Link href="/signup" className={styles.secondary}>
              {dict.home.startTrial}
            </Link>
            <a href="#pricing" className={styles.secondary}>
              {dict.home.seePlans}
            </a>
          </div>
          <p className={styles.fine}>{dict.home.fineprint}</p>
        </section>

        <section id="features" className={styles.section}>
          <h2>{dict.home.featuresTitle}</h2>
          <p className={styles.sectionLead}>{dict.home.featuresLead}</p>
          <ul className={styles.featureGrid}>
            {features.map(([title, body]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="numbers" className={styles.section}>
          <h2>{dict.home.numbersTitle}</h2>
          <p className={styles.sectionLead}>{dict.home.numbersLead}</p>
          <div className={styles.numberStrip}>
            <span>+33 1 · Paris</span>
            <span>+33 4 · Lyon</span>
            <span>+33 2 · Nantes</span>
            <span>+33 3 · Lille</span>
          </div>
          <p className={styles.fine}>{dict.home.numbersFine}</p>
        </section>

        <section id="pricing" className={styles.section}>
          <h2>{dict.home.pricingTitle}</h2>
          <p className={styles.sectionLead}>{dict.home.pricingLead}</p>
          <div className={styles.pricingGrid}>
            {visiblePlans.map((plan) => (
              <article key={plan.code} className={styles.priceCard}>
                <h3>{plan.name}</h3>
                <p className={styles.price}>
                  {formatMoney(plan.priceCents, locale)}
                  <span>{dict.common.perMonth}</span>
                </p>
                <ul>
                  <li>
                    {plan.includedSeats} {dict.common.agents}
                  </li>
                  <li>
                    {plan.includedDids} {dict.common.numbers}
                  </li>
                  <li>
                    {formatNumber(plan.includedMinutes, locale)}{" "}
                    {dict.common.minutes}
                  </li>
                  <li>{dict.common.webrtc}</li>
                  {plan.features.crmSync ? <li>{dict.common.crmSync}</li> : null}
                  {plan.features.apiAccess ? <li>{dict.common.api}</li> : null}
                  {plan.features.predictive ? (
                    <li>{dict.common.predictive}</li>
                  ) : null}
                </ul>
                <Link
                  href={`/signup?plan=${plan.code}`}
                  className={styles.primary}
                >
                  {t(dict, "home.choosePlan", { plan: plan.name })}
                </Link>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>{dict.brand}</span>
        <Link href="/health">{dict.home.systemStatus}</Link>
        <Link href="/app">{dict.home.customerArea}</Link>
        <LanguageSwitcher locale={locale} label={dict.language} />
      </footer>
    </div>
  );
}
