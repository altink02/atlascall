import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { BillingClient } from "./billing-client";

export default async function BillingPage() {
  const { dict, role, authMode } = await getAppContext();
  if (!can(role, "tenant.billing.view") && !can(role, "platform.billing.manage")) {
    redirect("/app");
  }
  return (
    <AppShell active="/app/billing">
      <BillingClient dict={dict} authMode={authMode} />
    </AppShell>
  );
}
