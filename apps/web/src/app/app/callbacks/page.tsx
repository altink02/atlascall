import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { CallbacksClient } from "./callbacks-client";

export default async function CallbacksPage() {
  const { locale, authMode, role } = await getAppContext();
  if (!can(role, "agent.callbacks.own") && !can(role, "tenant.leads.manage")) {
    redirect("/app");
  }
  return (
    <AppShell active="/app/callbacks">
      <CallbacksClient locale={locale} mode={authMode} />
    </AppShell>
  );
}
