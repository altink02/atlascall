import { DEMO_AGENTS } from "@/demo/seed";
import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { can } from "@atlascall/rbac";
import { redirect } from "next/navigation";
import styles from "../app.module.css";

export default async function LivePage() {
  const { locale, dict, role } = await getAppContext();
  if (!can(role, "ops.live.view")) {
    redirect("/app");
  }

  const available = DEMO_AGENTS.filter((a) => a.status === "available").length;
  const onCall = DEMO_AGENTS.filter((a) => a.status === "on_call").length;

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/live">
      <h1>{dict.demo.pageLive}</h1>
      <p className={styles.lead}>{dict.demo.pageLiveLead}</p>
      <div className={styles.metrics}>
        <article>
          <h2>Available</h2>
          <p className={styles.metricValue}>{available}</p>
        </article>
        <article>
          <h2>On call</h2>
          <p className={styles.metricValue}>{onCall}</p>
        </article>
        <article>
          <h2>Agents</h2>
          <p className={styles.metricValue}>{DEMO_AGENTS.length}</p>
        </article>
      </div>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{dict.demo.colName}</th>
            <th>{dict.nav.status}</th>
            <th>Calls today</th>
          </tr>
        </thead>
        <tbody>
          {DEMO_AGENTS.map((a) => (
            <tr key={a.id}>
              <td>{a.name}</td>
              <td>
                <span className={styles.statusPill}>{a.status}</span>
              </td>
              <td>{a.callsToday}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AppShell>
  );
}
