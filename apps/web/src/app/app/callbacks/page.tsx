import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import styles from "../app.module.css";

export default async function CallbacksPage() {
  const { locale, dict, role } = await getAppContext();
  const rows = [
    { who: "Jonas Berg", when: "Today 14:30", status: "due" },
    { who: "Elena Krasniqi", when: "Tomorrow 10:00", status: "scheduled" },
  ];
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/callbacks">
      <h1>{dict.demo.pageCallbacks}</h1>
      <p className={styles.lead}>{dict.demo.pageCallbacksLead}</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{dict.demo.colName}</th>
            <th>When</th>
            <th>{dict.nav.status}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.who}>
              <td>{r.who}</td>
              <td>{r.when}</td>
              <td>{r.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AppShell>
  );
}
