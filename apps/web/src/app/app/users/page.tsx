import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { UsersClient } from "./users-client";

export default async function UsersPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/users">
      <UsersClient dict={dict} />
    </AppShell>
  );
}
