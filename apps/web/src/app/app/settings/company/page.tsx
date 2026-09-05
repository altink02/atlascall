import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SettingsCompanyClient } from "./company-client";

export default async function SettingsCompanyPage() {
  const { authMode } = await getAppContext();
  return (
    <AppShell active="/app/settings">
      <SettingsCompanyClient authMode={authMode} />
    </AppShell>
  );
}
