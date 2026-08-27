import { DEMO_LEADS } from "@/demo/seed";
import { DEMO_PAID_E164 } from "@atlascall/numbers";
import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import styles from "../app.module.css";
import Link from "next/link";

export default async function AgentPage() {
  const { locale, dict, role } = await getAppContext();
  const lead = DEMO_LEADS[0]!;

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/agent">
      <h1>{dict.demo.pageAgent}</h1>
      <p className={styles.lead}>{dict.demo.pageAgentLead}</p>
      <p className={styles.lead}>
        {dict.demo.usingDemoNumber.replace("{number}", DEMO_PAID_E164)}
      </p>
      <div className={styles.metrics}>
        <article>
          <h2>{dict.demo.colName}</h2>
          <p className={styles.metricValue} style={{ fontSize: "1.3rem" }}>
            {lead.name}
          </p>
          <p>{lead.company}</p>
        </article>
        <article>
          <h2>{dict.demo.colPhone}</h2>
          <p className={styles.metricValue} style={{ fontSize: "1.3rem" }}>
            {lead.phone}
          </p>
          <p>{lead.status}</p>
        </article>
        <article>
          <h2>Script</h2>
          <p>
            Hi {lead.name}, this is a demo script section for opening / discovery
            / close.
          </p>
        </article>
      </div>
      <div className={styles.actions}>
        <Link href="/app/autodialer" className={styles.primary}>
          {dict.demo.simulateCall}
        </Link>
      </div>
      <p className={styles.lead} style={{ marginTop: "1rem" }}>
        {dict.demo.noRealCall}
      </p>
    </AppShell>
  );
}
