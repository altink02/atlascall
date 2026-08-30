import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { AutodialerClient } from "./autodialer-client";

export default async function AutodialerPage() {
  const { authMode, role } = await getAppContext();
  if (!can(role, "agent.autodial") && !can(role, "agent.desktop")) {
    redirect("/app");
  }
  return (
    <AppShell active="/app/autodialer">
      <AutodialerClient authMode={authMode} />
    </AppShell>
  );
}
