import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { isPlatformRole } from "@atlascall/rbac";
import { PlatformConsole } from "./platform-console";
import styles from "../app/app.module.css";

export default async function PlatformPage() {
  const { locale, dict, role } = await getAppContext();
  if (!isPlatformRole(role)) {
    redirect("/app");
  }

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/platform">
      <h1>{dict.platform.title}</h1>
      <p className={styles.lead}>{dict.platform.lead}</p>
      <PlatformConsole dict={dict} />
    </AppShell>
  );
}
