import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { UsersClient } from "./users-client";

export default async function UsersPage() {
  const { dict, authMode, role } = await getAppContext();
  if (!can(role, "tenant.users.manage")) {
    redirect("/app");
  }
  return (
    <AppShell active="/app/users">
      <UsersClient dict={dict} authMode={authMode} />
    </AppShell>
  );
}
