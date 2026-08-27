import Link from "next/link";
import { MockNumberProvider } from "@atlascall/numbers";
import styles from "../app.module.css";

export default async function NumbersPage() {
  const provider = new MockNumberProvider();
  const numbers = await provider.search({ country: "FR", kind: "geographic" });

  return (
    <div className={styles.shell}>
      <aside className={styles.aside}>
        <Link href="/" className={styles.brand}>
          AtlasCall
        </Link>
        <nav aria-label="Application">
          <Link href="/app">Tableau de bord</Link>
          <Link href="/app/numbers">Numéros</Link>
          <Link href="/app/billing">Abonnement</Link>
        </nav>
      </aside>
      <main className={styles.main}>
        <h1>Catalogue numéros FR</h1>
        <p className={styles.lead}>
          Inventaire mock (sans opérateur). L&apos;achat réel passera par
          Telnyx/OVH/wholesale derrière <code>NumberProvider</code>.
        </p>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Numéro</th>
              <th>Région</th>
              <th>Mensuel</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {numbers.map((n) => (
              <tr key={n.id}>
                <td>{n.e164}</td>
                <td>{n.regionLabel ?? "—"}</td>
                <td>{(n.monthlyPriceCents / 100).toFixed(2)} €</td>
                <td>{n.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    </div>
  );
}
