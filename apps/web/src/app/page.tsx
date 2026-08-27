import Link from "next/link";
import { DEFAULT_PLANS } from "@atlascall/billing";
import styles from "./page.module.css";

const visiblePlans = DEFAULT_PLANS.filter((p) => p.code !== "enterprise");

function eur(cents: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export default function HomePage() {
  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Link href="/" className={styles.logo}>
          AtlasCall
        </Link>
        <nav className={styles.navLinks} aria-label="Principal">
          <a href="#features">Fonctionnalités</a>
          <a href="#pricing">Tarifs</a>
          <a href="#numbers">Numéros</a>
          <Link href="/health">Statut</Link>
          <Link href="/app" className={styles.navCta}>
            Ouvrir l&apos;app
          </Link>
        </nav>
      </header>

      <main>
        <section className={styles.hero}>
          <p className={styles.eyebrow}>Centre d&apos;appels sortants · France</p>
          <h1 className={styles.brand}>AtlasCall</h1>
          <p className={styles.tagline}>
            Plateforme d&apos;appels sortants prête à vendre : agents, campagnes,
            conformité, CRM, numéros VoIP inclus, abonnement en ligne.
          </p>
          <div className={styles.ctaRow}>
            <Link href="/signup" className={styles.primary}>
              Démarrer l&apos;essai
            </Link>
            <a href="#pricing" className={styles.secondary}>
              Voir les offres
            </a>
          </div>
          <p className={styles.fine}>
            Conformité avant composition. Pas de spoofing. Mode démo sans
            opérateur SIP.
          </p>
        </section>

        <section id="features" className={styles.section}>
          <h2>Tout ce qu&apos;une équipe vente a besoin</h2>
          <p className={styles.sectionLead}>
            Un seul navigateur. Pas besoin d&apos;ouvrir Asterisk, Redis ou cinq
            outils séparés.
          </p>
          <ul className={styles.featureGrid}>
            {[
              ["Bureau agent", "Script, fiche lead, dispositions, callbacks."],
              ["Dialer", "Manuel, preview, progressif — fail-safe."],
              ["Numéros FR", "DID géographiques inclus selon l'offre."],
              ["Conformité", "Consentement, horaires, suppression, audit."],
              ["CRM ventes", "Pipeline, produits, commissions."],
              ["Supervision", "Wallboard temps réel et enregistrements."],
            ].map(([title, body]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="numbers" className={styles.section}>
          <h2>Numéros VoIP inclus</h2>
          <p className={styles.sectionLead}>
            Activez des numéros géographiques français (01–05) via le catalogue
            AtlasCall. Portabilité et opérateurs réels (Telnyx / OVH / wholesale)
            se branchent derrière la même API.
          </p>
          <div className={styles.numberStrip}>
            <span>+33 1 · Paris</span>
            <span>+33 4 · Lyon</span>
            <span>+33 2 · Nantes</span>
            <span>+33 3 · Lille</span>
          </div>
          <p className={styles.fine}>
            Les mobiles 06/07 exigent un chemin réglementaire conforme ARCEP —
            AtlasCall les bloque comme CLI sortant par défaut.
          </p>
        </section>

        <section id="pricing" className={styles.section}>
          <h2>Abonnements</h2>
          <p className={styles.sectionLead}>
            Tarifs de lancement (HT). Stripe Checkout en Phase C2. Enterprise sur
            devis.
          </p>
          <div className={styles.pricingGrid}>
            {visiblePlans.map((plan) => (
              <article key={plan.code} className={styles.priceCard}>
                <h3>{plan.name}</h3>
                <p className={styles.price}>
                  {eur(plan.priceCents)}
                  <span>/ mois</span>
                </p>
                <ul>
                  <li>{plan.includedSeats} agents</li>
                  <li>{plan.includedDids} numéros FR</li>
                  <li>{plan.includedMinutes.toLocaleString("fr-FR")} minutes</li>
                  <li>WebRTC softphone</li>
                  {plan.features.crmSync ? <li>Sync CRM</li> : null}
                  {plan.features.apiAccess ? <li>API</li> : null}
                  {plan.features.predictive ? <li>Predictive (flag)</li> : null}
                </ul>
                <Link href={`/signup?plan=${plan.code}`} className={styles.primary}>
                  Choisir {plan.name}
                </Link>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>AtlasCall</span>
        <Link href="/health">Statut système</Link>
        <Link href="/app">Espace client</Link>
      </footer>
    </div>
  );
}
