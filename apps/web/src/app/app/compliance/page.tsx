import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import styles from "../app.module.css";

export default async function CompliancePage() {
  const { locale, dict, role } = await getAppContext();
  const rules = [
    "Consent required before outbound",
    "Calling hours enforced",
    "Suppression / DNC checked",
    "Attempt limits enforced",
    "Unknown compliance status → DO NOT CALL",
  ];
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/compliance">
      <h1>{dict.demo.pageCompliance}</h1>
      <p className={styles.lead}>{dict.demo.pageComplianceLead}</p>
      <ul className={styles.lead} style={{ paddingLeft: "1.2rem" }}>
        {rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </AppShell>
  );
}
