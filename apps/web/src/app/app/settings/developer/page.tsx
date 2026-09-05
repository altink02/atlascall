import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SettingsDeveloperClient } from "./developer-client";

export default async function SettingsDeveloperPage() {
  const { authMode } = await getAppContext();
  return (
    <AppShell active="/app/settings">
      <SettingsDeveloperClient authMode={authMode} />
    </AppShell>
  );
}
