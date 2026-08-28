import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { AppClient } from "./app-client";

export default async function AppHomePage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app">
      <AppClient />
    </AppShell>
  );
}
