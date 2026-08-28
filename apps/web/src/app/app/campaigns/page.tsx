import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { CampaignsClient } from "./campaigns-client";

export default async function CampaignsPage() {
  const { locale, dict, role } = await getAppContext();

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/campaigns">
      <CampaignsClient />
    </AppShell>
  );
}
