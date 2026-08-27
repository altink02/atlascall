import Link from "next/link";
import styles from "./app.module.css";

const nav = [
  { href: "/app", label: "Tableau de bord" },
  { href: "/app/numbers", label: "Numéros" },
  { href: "/app/billing", label: "Abonnement" },
  { href: "/health", label: "Statut" },
];

export default function AppHomePage() {
  return (
    <div className={styles.shell}>
      <aside className={styles.aside}>
        <Link href="/" className={styles.brand}>
          AtlasCall
        </Link>
        <nav aria-label="Application">
          {nav.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <p className={styles.asideNote}>Mode démo · org locale</p>
      </aside>
      <main className={styles.main}>
        <h1>Tableau de bord</h1>
        <p className={styles.lead}>
          Vue opérateur. Les modules campagnes / leads / agents s&apos;activent
          aux phases 5–8. Les blocs ci-dessous sont déjà branchés sur le modèle
          commercial (sièges, DID, minutes).
        </p>
        <div className={styles.metrics}>
          <article>
            <h2>Agents</h2>
            <p className={styles.metricValue}>0 / 10</p>
            <p>Offre Growth (sièges inclus)</p>
          </article>
          <article>
            <h2>Numéros</h2>
            <p className={styles.metricValue}>0 / 5</p>
            <p>DID FR à provisionner</p>
          </article>
          <article>
            <h2>Minutes</h2>
            <p className={styles.metricValue}>0 / 5 000</p>
            <p>Compteur usage mensuel</p>
          </article>
        </div>
        <div className={styles.actions}>
          <Link href="/app/numbers" className={styles.primary}>
            Choisir un numéro FR
          </Link>
          <Link href="/app/billing" className={styles.secondary}>
            Gérer l&apos;abonnement
          </Link>
        </div>
      </main>
    </div>
  );
}
