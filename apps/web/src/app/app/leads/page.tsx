import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { LeadsClient } from "./leads-client";

export default async function LeadsPage() {
  const { authMode, role } = await getAppContext();
  if (!can(role, "agent.desktop") && !can(role, "tenant.leads.manage") && !can(role, "ops.live.view")) {
    redirect("/app");
  }
  const canManage = can(role, "tenant.leads.manage");
  return (
    <AppShell active="/app/leads">
      <LeadsClient authMode={authMode} canManage={canManage} />
    </AppShell>
  );
}
