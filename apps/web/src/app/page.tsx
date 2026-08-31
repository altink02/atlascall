import Link from "next/link";
import { DEFAULT_PLANS } from "@atlascall/billing";
import { MarketingNav } from "@/components/marketing-nav";
import { LanguageSwitcher } from "@/components/language-switcher";
import { HeroVisual } from "@/components/marketing/hero-visual";
import { FEATURE_ICONS, TUTORIAL_ICONS } from "@/components/marketing/feature-icons";
import { PlanMascot } from "@/components/marketing/plan-mascot";
import { ShowcaseIllustration } from "@/components/marketing/showcase-illustration";
import { TestimonialAvatar } from "@/components/marketing/testimonial-avatar";
import { formatMoney, formatNumber, getDictionary, getLocale, t } from "@/i18n/get-dictionary";
import styles from "./page.module.css";

export const revalidate = 3600;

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
        support={dict.nav.support}
        status={dict.nav.status}
        openApp={dict.common.tryDemo}
        login={dict.login.submit}
        register={dict.signup.createAccount}
        menu={dict.common.menu}
        close={dict.common.close}
      />

      <section className={styles.hero}>
        <div className={styles.heroGrid}>
          <div className={styles.heroCopy}>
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
            <ul className={styles.heroChecks}>
              {dict.home.heroChecks.map((item) => (
                <li key={item}>
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <HeroVisual />
        </div>
      </section>

      <section className={styles.statsBar} aria-label={dict.home.statsTitle}>
        {dict.home.stats.map((stat) => (
          <div key={stat.label} className={styles.statItem}>
            <span className={styles.statValue}>{stat.value}</span>
            <span className={styles.statLabel}>{stat.label}</span>
          </div>
        ))}
      </section>

      <section className={styles.trustBar}>
        <p>{dict.home.trustedBy}</p>
        <ul className={styles.trustLogos} aria-hidden="true">
          {dict.home.trustNames.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </section>

      <section id="pricing" className={styles.sectionAlt}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionBadge}>{dict.nav.pricing}</span>
          <h2>{dict.home.pricingTitle}</h2>
          <p>{dict.home.pricingLead}</p>
        </div>
        <div className={styles.pricingGrid}>
          {visiblePlans.map((plan) => (
            <article key={plan.code} className={plan.code === "growth" ? `${styles.priceCard} ${styles.priceCardFeatured}` : styles.priceCard}>
              <PlanMascot plan={plan.code} className={styles.priceMascot} />
              {plan.code === "growth" && <span className={styles.priceBadge}>{dict.home.popularPlan}</span>}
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

      <section id="tutorial" className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionBadge}>{dict.home.tutorialTitle}</span>
          <h2>{dict.home.tutorialTitle}</h2>
          <p>{dict.home.tutorialLead}</p>
        </div>
        <ol className={styles.stepsList}>
          {dict.home.tutorialSteps.map((step, i) => {
            const StepIcon = TUTORIAL_ICONS[i] ?? TUTORIAL_ICONS[0];
            return (
              <li key={step.title} className={styles.stepItem}>
                <span className={styles.stepIconWrap}>
                  <StepIcon className={styles.stepIcon} />
                </span>
                <div>
                  <span className={styles.stepNum}>0{i + 1}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section id="features" className={styles.sectionAlt}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionBadge}>{dict.nav.features}</span>
          <h2>{dict.home.featuresTitle}</h2>
          <p>{dict.home.featuresLead}</p>
        </div>
        <div className={styles.featuresGrid}>
          {features.map(({ title, body }, i) => {
            const Icon = FEATURE_ICONS[i] ?? FEATURE_ICONS[0];
            return (
              <article key={title} className={styles.featureCard}>
                <span className={styles.featureIconWrap}>
                  <Icon className={styles.featureIcon} />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className={styles.showcase}>
        <div className={styles.showcaseInner}>
          <div className={styles.showcaseCopy}>
            <span className={styles.sectionBadge}>{dict.home.showcaseBadge}</span>
            <h2>{dict.home.showcaseTitle}</h2>
            <p>{dict.home.showcaseLead}</p>
            <Link href="/api/demo/enter" className={styles.btnPrimary}>
              {dict.home.ctaDemo}
            </Link>
          </div>
          <ShowcaseIllustration />
        </div>
      </section>

      <section className={styles.whySection}>
        <div className={styles.whyInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionBadge}>{dict.home.whyBadge}</span>
            <h2>{dict.home.whyTitle}</h2>
          </div>
          <div className={styles.whyGrid}>
            {dict.home.whyItems.map((item) => (
              <article key={item.title} className={styles.whyCard}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.testimonialsSection}>
        <div className={styles.testimonialsInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionBadge}>{dict.home.testimonialsBadge}</span>
            <h2>{dict.home.testimonialsTitle}</h2>
            <p>{dict.home.testimonialsLead}</p>
          </div>
          <div className={styles.testimonialsGrid}>
            {dict.home.testimonials.map((item, i) => (
              <blockquote key={item.name} className={styles.testimonialCard}>
                <p className={styles.testimonialQuote}>&ldquo;{item.quote}&rdquo;</p>
                <footer className={styles.testimonialAuthor}>
                  <TestimonialAvatar name={item.name} index={i} className={styles.testimonialAvatar} />
                  <div>
                    <strong>{item.name}</strong>
                    <span>{item.role} · {item.company}</span>
                  </div>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      <section id="demo" className={styles.section}>
        <div className={styles.demoPanel}>
          <div className={styles.demoPanelCopy}>
            <h2>{dict.nav.application}</h2>
            <p>{dict.common.demoBanner}</p>
          </div>
          <Link href="/api/demo/enter" className={styles.btnPrimary}>
            {dict.common.tryDemo} →
          </Link>
        </div>
      </section>

      <section id="support" className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionBadge}>{dict.nav.support}</span>
          <h2>{dict.home.supportTitle}</h2>
          <p>{dict.home.supportLead}</p>
        </div>
        <div className={styles.ctaPanel}>
          <p>
            <a href={`mailto:${dict.home.supportEmail}`}>{dict.home.supportEmail}</a>
          </p>
          <div className={styles.heroCtas}>
            <Link href="/login" className={styles.btnPrimary}>{dict.home.supportCtaLogin}</Link>
            <Link href="/api/demo/enter" className={styles.btnSecondary}>{dict.home.supportCtaDemo}</Link>
          </div>
        </div>
      </section>

      <section id="faq" className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionBadge}>{dict.home.faqTitle}</span>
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
        <div className={styles.ctaPanel}>
          <h2>{dict.home.ctaTitle}</h2>
          <p>{dict.home.ctaLead}</p>
          <div className={styles.heroCtas}>
            <Link href="/api/demo/enter" className={styles.btnPrimary}>{dict.home.ctaDemo}</Link>
            <Link href="/signup" className={styles.btnSecondary}>{dict.home.ctaRegister}</Link>
          </div>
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
