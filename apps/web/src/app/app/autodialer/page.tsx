import { DEMO_PAID_E164 } from "@atlascall/numbers";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { AutodialerClient } from "./autodialer-client";
import styles from "../app.module.css";

export default async function AutodialerPage() {
  const { locale, dict, role } = await getAppContext();

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/autodialer">
      <h1>{dict.demo.pageAutodialer}</h1>
      <p className={styles.lead}>{dict.demo.pageAutodialerLead}</p>
      <AutodialerClient dict={dict} demoNumber={DEMO_PAID_E164} />
    </AppShell>
  );
}
