import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SettingsProfileClient } from "./profile-client";

export default async function SettingsProfilePage() {
  const { authMode } = await getAppContext();
  return (
    <AppShell active="/app/settings">
      <SettingsProfileClient authMode={authMode} />
    </AppShell>
  );
}
