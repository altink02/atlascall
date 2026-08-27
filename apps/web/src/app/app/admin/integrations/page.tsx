import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { IntegrationsClient } from "./integrations-client";

export default async function IntegrationsAdminPage() {
  const { locale, dict, role } = await getAppContext();
  if (!can(role, "platform.integrations.manage")) {
    redirect("/app");
  }

  return (
    <AppShell
      dict={dict}
      locale={locale}
      role={role}
      active="/app/admin/integrations"
    >
      <IntegrationsClient dict={dict} />
    </AppShell>
  );
}
