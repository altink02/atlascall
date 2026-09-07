import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { CallsClient } from "./calls-client";

export default async function CallsPage() {
  const { authMode, role } = await getAppContext();
  if (!can(role, "ops.calls.view") && !can(role, "agent.dial")) {
    redirect("/app");
  }
  return (
    <AppShell active="/app/calls">
      <CallsClient authMode={authMode} role={role} />
    </AppShell>
  );
}
