import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { ScriptsClient } from "./scripts-client";

export default async function ScriptsPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/scripts">
      <ScriptsClient />
    </AppShell>
  );
}
