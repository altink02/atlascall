import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { ReportsClient } from "./reports-client";

export default async function ReportsPage() {
  const { authMode, role } = await getAppContext();
  if (!can(role, "reports.tenant") && !can(role, "platform.reports.cross_tenant")) {
    redirect("/app");
  }
  return (
    <AppShell active="/app/reports">
      <ReportsClient authMode={authMode} />
    </AppShell>
  );
}
