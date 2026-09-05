import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SettingsNotificationsClient } from "./notifications-client";

export default async function SettingsNotificationsPage() {
  const { authMode } = await getAppContext();
  return (
    <AppShell active="/app/settings">
      <SettingsNotificationsClient authMode={authMode} />
    </AppShell>
  );
}
