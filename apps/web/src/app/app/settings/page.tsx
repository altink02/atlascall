import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
  const { authMode } = await getAppContext();
  return (
    <AppShell active="/app/settings">
      <SettingsClient authMode={authMode} />
    </AppShell>
  );
}
