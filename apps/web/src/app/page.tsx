import Link from "next/link";
import { DEFAULT_PLANS } from "@atlascall/billing";
import { LanguageSwitcher } from "@/components/language-switcher";
import { formatMoney, formatNumber, getDictionary, getLocale, t } from "@/i18n/get-dictionary";
import styles from "./page.module.css";

const visiblePlans = DEFAULT_PLANS.filter((p) => p.code !== "enterprise");

const DEMO_MODULES = [
  { label: "Dashboard", desc: "Real-time KPIs", icon: "📊" },
  { label: "Agent Desktop", desc: "Scripts + dispositions", icon: "🖥️" },
  { label: "Autodialer", desc: "Queue + progressive dial", icon: "📞" },
  { label: "Leads + CSV", desc: "Bulk import wizard", icon: "📋" },
  { label: "Campaigns", desc: "State machine + modes", icon: "🎯" },
  { label: "Sales Pipeline", desc: "Kanban + commissions", icon: "💰" },
  { label: "Compliance", desc: "DNC + consent engine", icon: "🛡️" },
  { label: "Live Wallboard", desc: "Agent status in real-time", icon: "🔴" },
  { label: "Recordings", desc: "Playback + retention", icon: "🎙️" },
  { label: "Reports", desc: "Agent + campaign stats", icon: "📈" },
  { label: "Callbacks", desc: "Scheduled follow-ups", icon: "📅" },
  { label: "VoIP Numbers", desc: "DID catalog + SIP", icon: "☎️" },
];

const SOCIAL_PROOF = [
  { value: "10k+", label: "Calls delivered in demo" },
  { value: "3", label: "Demo agents active" },
  { value: "< 1s", label: "UI response time" },
  { value: "0 €", label: "Cost to explore" },
];

export default async function HomePage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  const features = [
    {
      icon: "🖥️",
      title: dict.home.featureAgentTitle,
      body: dict.home.featureAgentBody,
      accent: "#2f6fed",
    },
    {
      icon: "📞",
      title: dict.home.featureDialerTitle,
      body: dict.home.featureDialerBody,
      accent: "#22c55e",
    },
    {
      icon: "☎️",
      title: dict.home.featureNumbersTitle,
      body: dict.home.featureNumbersBody,
      accent: "#8b5cf6",
    },
    {
      icon: "🛡️",
      title: dict.home.featureComplianceTitle,
      body: dict.home.featureComplianceBody,
      accent: "#f59e0b",
    },
    {
      icon: "💰",
      title: dict.home.featureCrmTitle,
      body: dict.home.featureCrmBody,
      accent: "#06b6d4",
    },
    {
      icon: "📊",
      title: dict.home.featureSupervisionTitle,
      body: dict.home.featureSupervisionBody,
      accent: "#ef4444",
    },
  ];

  return (
    <div className={styles.page}>
      {/* ─── Navigation ─── */}
      <header className={styles.nav}>
        <div className={styles.navInner}>
          <Link href="/" className={styles.logo}>
            <span className={styles.logoIcon}>📞</span>
            <span>{dict.brand}</span>
          </Link>
          <nav className={styles.navLinks} aria-label={dict.nav.primary}>
            <a href="#features">{dict.nav.features}</a>
            <a href="#demo">{dict.nav.application}</a>
            <a href="#pricing">{dict.nav.pricing}</a>
            <Link href="/health">{dict.nav.status}</Link>
          </nav>
          <div className={styles.navActions}>
            <LanguageSwitcher locale={locale} label={dict.language} />
            <Link href="/app" className={styles.btnNav}>
              {dict.nav.openApp}
            </Link>
          </div>
        </div>
      </header>

      {/* ─── Hero ─── */}
      <section className={styles.hero}>
        <div className={styles.heroBadge}>
          <span className={styles.heroBadgeDot} />
          {dict.home.eyebrow}
        </div>
        <h1 className={styles.heroTitle}>
          The outbound platform
          <br />
          <span className={styles.heroAccent}>your team will actually use</span>
        </h1>
        <p className={styles.heroSubtitle}>
          {dict.home.tagline}
        </p>
        <div className={styles.heroCtas}>
          <Link href="/app" className={styles.btnPrimary}>
            <span>🚀</span>
            {dict.common.tryDemo}
          </Link>
          <a href="#features" className={styles.btnGhost}>
            {dict.nav.features}
          </a>
        </div>
        <p className={styles.heroFine}>{dict.home.fineprint}</p>

        {/* Stats */}
        <div className={styles.heroStats}>
          {SOCIAL_PROOF.map(({ value, label }) => (
            <div key={label} className={styles.heroStat}>
              <span className={styles.heroStatValue}>{value}</span>
              <span className={styles.heroStatLabel}>{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Demo Modules Showcase ─── */}
      <section id="demo" className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>{dict.nav.application}</h2>
          <p>Every screen is live — no screenshots, no slideshows.</p>
        </div>
        <div className={styles.moduleGrid}>
          {DEMO_MODULES.map(({ label, desc, icon }) => (
            <Link key={label} href="/app" className={styles.moduleCard}>
              <span className={styles.moduleIcon}>{icon}</span>
              <span className={styles.moduleLabel}>{label}</span>
              <span className={styles.moduleDesc}>{desc}</span>
            </Link>
          ))}
        </div>
        <div className={styles.demoNote}>
          <span>🔒</span>
          {dict.common.demoBanner}
        </div>
      </section>

      {/* ─── Features ─── */}
      <section id="features" className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>{dict.home.featuresTitle}</h2>
          <p>{dict.home.featuresLead}</p>
        </div>
        <div className={styles.featuresGrid}>
          {features.map(({ icon, title, body, accent }) => (
            <div key={title} className={styles.featureCard}>
              <div className={styles.featureIconWrap} style={{ background: `${accent}18`, border: `1px solid ${accent}33` }}>
                <span className={styles.featureIcon}>{icon}</span>
              </div>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Numbers ─── */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>{dict.home.numbersTitle}</h2>
          <p>{dict.home.numbersLead}</p>
        </div>
        <div className={styles.numberPillRow}>
          {["+33 1 · Paris", "+33 4 · Lyon", "+33 2 · Nantes", "+33 3 · Lille", "+33 5 · Bordeaux", "+336 · Mobile"].map((n) => (
            <span key={n} className={styles.numberPill}>{n}</span>
          ))}
        </div>
        <p className={styles.numbersFine}>{dict.home.numbersFine}</p>
      </section>

      {/* ─── Pricing ─── */}
      <section id="pricing" className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>{dict.home.pricingTitle}</h2>
          <p>{dict.home.pricingLead}</p>
        </div>
        <div className={styles.pricingGrid}>
          {visiblePlans.map((plan) => (
            <article key={plan.code} className={styles.priceCard}>
              <div className={styles.priceCardHeader}>
                <h3>{plan.name}</h3>
                <div className={styles.priceTag}>
                  <span className={styles.priceValue}>{formatMoney(plan.priceCents, locale)}</span>
                  <span className={styles.pricePer}>{dict.common.perMonth}</span>
                </div>
              </div>
              <ul className={styles.priceFeatures}>
                <li>{plan.includedSeats} {dict.common.agents}</li>
                <li>{plan.includedDids} {dict.common.numbers}</li>
                <li>{formatNumber(plan.includedMinutes, locale)} {dict.common.minutes}</li>
                <li>{dict.common.webrtc}</li>
                {plan.features.crmSync ? <li>{dict.common.crmSync}</li> : null}
                {plan.features.apiAccess ? <li>{dict.common.api}</li> : null}
                {plan.features.predictive ? <li>{dict.common.predictive}</li> : null}
              </ul>
              <Link href={`/signup?plan=${plan.code}`} className={plan.code === "growth" ? styles.btnPrimary : styles.btnOutline}>
                {t(dict, "home.choosePlan", { plan: plan.name })}
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* ─── Footer ─── */}
      <footer className={styles.footer}>
        <div className={styles.footerLeft}>
          <span className={styles.footerLogo}>📞 {dict.brand}</span>
          <span className={styles.footerTagline}>{dict.home.tagline}</span>
        </div>
        <div className={styles.footerLinks}>
          <Link href="/health">{dict.home.systemStatus}</Link>
          <Link href="/app">{dict.home.customerArea}</Link>
          <LanguageSwitcher locale={locale} label={dict.language} />
        </div>
      </footer>
    </div>
  );
}
