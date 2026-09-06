import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { can } from "@atlascall/rbac";
import { NumbersClient } from "./numbers-client";

export default async function NumbersPage() {
  const { dict, authMode, role, basePath } = await getAppContext();
  const canManage =
    role === "PLATFORM_SUPER_ADMIN" || can(role, "tenant.telephony.manage");
  return (
    <AppShell active="/app/numbers">
      <NumbersClient
        dict={dict}
        authMode={authMode}
        canManageCallerIds={canManage}
        basePath={basePath}
      />
    </AppShell>
  );
}
