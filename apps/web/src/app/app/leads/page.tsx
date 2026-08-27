import { DEMO_LEADS } from "@/demo/seed";
import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import styles from "../app.module.css";

export default async function LeadsPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/leads">
      <h1>{dict.demo.pageLeads}</h1>
      <p className={styles.lead}>{dict.demo.pageLeadsLead}</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{dict.demo.colName}</th>
            <th>{dict.demo.colCompany}</th>
            <th>{dict.demo.colPhone}</th>
            <th>{dict.nav.status}</th>
            <th>{dict.demo.colAttempts}</th>
          </tr>
        </thead>
        <tbody>
          {DEMO_LEADS.map((l) => (
            <tr key={l.id}>
              <td>{l.name}</td>
              <td>{l.company}</td>
              <td>{l.phone}</td>
              <td>{l.status}</td>
              <td>{l.attempts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AppShell>
  );
}
