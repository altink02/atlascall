import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/settings">
      <SettingsClient />
    </AppShell>
  );
}
