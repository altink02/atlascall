import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { IntegrationsClient } from "./integrations-client";

export default async function IntegrationsAdminPage() {
  const { dict, role, authMode } = await getAppContext();
  if (!can(role, "platform.integrations.manage")) {
    redirect("/app");
  }

  return (
    <AppShell active="/app/admin/integrations">
      <IntegrationsClient dict={dict} authMode={authMode} />
    </AppShell>
  );
}
