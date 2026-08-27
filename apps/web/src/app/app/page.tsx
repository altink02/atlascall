import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import styles from "./app.module.css";
import Link from "next/link";

export default async function AppHomePage() {
  const { locale, dict, role } = await getAppContext();

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app">
      <h1>{dict.app.dashboardTitle}</h1>
      <p className={styles.lead}>{dict.app.dashboardLead}</p>
      <div className={styles.metrics}>
        <article>
          <h2>{dict.app.agentsMetric}</h2>
          <p className={styles.metricValue}>3 / 10</p>
          <p>{dict.app.agentsHint}</p>
        </article>
        <article>
          <h2>{dict.app.numbersMetric}</h2>
          <p className={styles.metricValue}>1 / 5</p>
          <p>{dict.app.numbersHint}</p>
        </article>
        <article>
          <h2>{dict.app.minutesMetric}</h2>
          <p className={styles.metricValue}>0 / 5 000</p>
          <p>{dict.app.minutesHint}</p>
        </article>
      </div>
      <div className={styles.actions}>
        <Link href="/app/autodialer" className={styles.primary}>
          {dict.app.openAutodialer}
        </Link>
        <Link href="/app/agent" className={styles.secondary}>
          {dict.nav.agentDesktop}
        </Link>
        <Link href="/app/numbers" className={styles.secondary}>
          {dict.app.pickNumber}
        </Link>
        <Link href="/app/billing" className={styles.secondary}>
          {dict.app.manageBilling}
        </Link>
      </div>
    </AppShell>
  );
}
