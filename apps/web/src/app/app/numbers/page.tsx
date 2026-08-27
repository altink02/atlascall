import {
  DEMO_ORG_ID,
  MockNumberProvider,
} from "@atlascall/numbers";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import styles from "../app.module.css";
import Link from "next/link";

export default async function NumbersPage() {
  const { locale, dict, role } = await getAppContext();
  const provider = new MockNumberProvider();
  const available = await provider.search({
    country: "FR",
    kind: "geographic",
    includeAssigned: true,
  });
  const assigned = await provider.listAssigned(DEMO_ORG_ID);

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/numbers">
      <h1>{dict.numbersPage.title}</h1>
      <p className={styles.lead}>{dict.numbersPage.lead}</p>

      <h2 style={{ marginTop: "1.5rem" }}>{dict.common.paidDemo}</h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{dict.numbersPage.colNumber}</th>
            <th>{dict.numbersPage.colRegion}</th>
            <th>{dict.numbersPage.colType}</th>
            <th>{dict.numbersPage.colStatus}</th>
          </tr>
        </thead>
        <tbody>
          {assigned.map((n) => (
            <tr key={n.id}>
              <td>{n.e164}</td>
              <td>{n.regionLabel ?? dict.common.dash}</td>
              <td>{n.demoPaid ? dict.common.paidDemo : n.kind}</td>
              <td>{n.status}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={{ marginTop: "1.5rem" }}>{dict.common.available}</h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{dict.numbersPage.colNumber}</th>
            <th>{dict.numbersPage.colRegion}</th>
            <th>{dict.numbersPage.colMonthly}</th>
            <th>{dict.numbersPage.colStatus}</th>
          </tr>
        </thead>
        <tbody>
          {available
            .filter((n) => !n.demoPaid)
            .map((n) => (
              <tr key={n.id}>
                <td>{n.e164}</td>
                <td>{n.regionLabel ?? dict.common.dash}</td>
                <td>{(n.monthlyPriceCents / 100).toFixed(2)} €</td>
                <td>{n.status}</td>
              </tr>
            ))}
        </tbody>
      </table>

      <div className={styles.actions}>
        <Link href="/app/autodialer" className={styles.primary}>
          {dict.app.openAutodialer}
        </Link>
      </div>
    </AppShell>
  );
}
