import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { ComplianceClient } from "./compliance-client";

export default async function CompliancePage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell active="/app/compliance">
      <ComplianceClient />
    </AppShell>
  );
}
