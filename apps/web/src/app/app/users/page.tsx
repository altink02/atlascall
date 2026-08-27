import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { UsersClient } from "./users-client";
import styles from "../app.module.css";

export default async function UsersPage() {
  const { locale, dict, role } = await getAppContext();
  if (!can(role, "tenant.users.manage")) {
    redirect("/app");
  }

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/users">
      <h1>{dict.usersPage.title}</h1>
      <p className={styles.lead}>{dict.usersPage.lead}</p>
      <UsersClient dict={dict} />
    </AppShell>
  );
}
