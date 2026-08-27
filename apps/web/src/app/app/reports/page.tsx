import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import styles from "../app.module.css";

export default async function ReportsPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/reports">
      <h1>{dict.demo.pageReports}</h1>
      <p className={styles.lead}>{dict.demo.pageReportsLead}</p>
      <div className={styles.metrics}>
        <article>
          <h2>Contact rate</h2>
          <p className={styles.metricValue}>28%</p>
        </article>
        <article>
          <h2>Conversion</h2>
          <p className={styles.metricValue}>6%</p>
        </article>
        <article>
          <h2>Talk time</h2>
          <p className={styles.metricValue}>3.2h</p>
        </article>
      </div>
    </AppShell>
  );
}
