import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { RecordingsArchive } from "./recordings-archive";
import styles from "../app.module.css";

export default async function RecordingsPage() {
  const { locale, dict, role } = await getAppContext();
  if (!can(role, "ops.recordings.review")) {
    redirect("/app");
  }

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/recordings">
      <h1>{dict.recordingsPage.title}</h1>
      <p className={styles.lead}>{dict.recordingsPage.lead}</p>
      <RecordingsArchive dict={dict} locale={locale} />
    </AppShell>
  );
}
