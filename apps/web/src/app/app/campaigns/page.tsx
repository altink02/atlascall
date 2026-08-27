import { DEMO_CAMPAIGNS } from "@/demo/seed";
import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import styles from "../app.module.css";
import Link from "next/link";

export default async function CampaignsPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/campaigns">
      <h1>{dict.demo.pageCampaigns}</h1>
      <p className={styles.lead}>{dict.demo.pageCampaignsLead}</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{dict.demo.colName}</th>
            <th>{dict.demo.colMode}</th>
            <th>{dict.demo.colState}</th>
            <th>{dict.nav.leads}</th>
            <th>{dict.demo.colAnswered}</th>
            <th>{dict.nav.numbers}</th>
          </tr>
        </thead>
        <tbody>
          {DEMO_CAMPAIGNS.map((c) => (
            <tr key={c.id}>
              <td>{c.name}</td>
              <td>{c.mode}</td>
              <td>{c.state}</td>
              <td>{c.leads}</td>
              <td>{c.answered}</td>
              <td>{c.dialerNumber}</td>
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
