import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import styles from "../app.module.css";

export default async function SalesPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/sales">
      <h1>{dict.demo.pageSales}</h1>
      <p className={styles.lead}>{dict.demo.pageSalesLead}</p>
      <div className={styles.metrics}>
        <article>
          <h2>Qualified</h2>
          <p className={styles.metricValue}>4</p>
        </article>
        <article>
          <h2>Proposal</h2>
          <p className={styles.metricValue}>2</p>
        </article>
        <article>
          <h2>Won</h2>
          <p className={styles.metricValue}>1</p>
        </article>
      </div>
    </AppShell>
  );
}
