import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { UsersClient } from "./users-client";

export default async function UsersPage() {
  const { dict, mode } = await getAppContext();
  return (
    <AppShell active="/app/users">
      <UsersClient dict={dict} authMode={mode} />
    </AppShell>
  );
}
