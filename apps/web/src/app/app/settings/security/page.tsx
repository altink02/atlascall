import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SettingsSecurityClient } from "./security-client";

export default async function SettingsSecurityPage() {
  const { authMode } = await getAppContext();
  return (
    <AppShell active="/app/settings">
      <SettingsSecurityClient authMode={authMode} />
    </AppShell>
  );
}
