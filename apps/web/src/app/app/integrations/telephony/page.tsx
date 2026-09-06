import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { TelephonyIntegrationsClient } from "./telephony-integrations-client";

export default async function TelephonyIntegrationsPage() {
  const { authMode, role, basePath } = await getAppContext();
  if (
    !can(role, "tenant.telephony.manage") &&
    !can(role, "platform.integrations.manage") &&
    !can(role, "agent.dial")
  ) {
    redirect(basePath);
  }
  return (
    <AppShell active="/app/integrations/telephony">
      <TelephonyIntegrationsClient authMode={authMode} basePath={basePath} />
    </AppShell>
  );
}
