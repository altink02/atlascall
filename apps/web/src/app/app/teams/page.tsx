import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { TeamsClient } from "./teams-client";

export default async function TeamsPage() {
  const { authMode, role } = await getAppContext();
  if (!can(role, "tenant.teams.manage") && !can(role, "ops.live.view")) {
    redirect("/app");
  }
  return (
    <AppShell active="/app/teams">
      <TeamsClient authMode={authMode} canManage={can(role, "tenant.teams.manage")} />
    </AppShell>
  );
}
