import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { CampaignsClient } from "./campaigns-client";

export default async function CampaignsPage() {
  const { authMode, role } = await getAppContext();
  if (
    !can(role, "tenant.campaigns.manage") &&
    !can(role, "tenant.leads.manage") &&
    !can(role, "ops.live.view")
  ) {
    redirect("/app");
  }
  return (
    <AppShell active="/app/campaigns">
      <CampaignsClient authMode={authMode} role={role} />
    </AppShell>
  );
}
