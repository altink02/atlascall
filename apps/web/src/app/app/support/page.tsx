import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { SupportClient } from "./support-client";

export default async function SupportPage() {
  const ctx = await getAppContext();

  return (
    <AppShell active="/app/support">
      <SupportClient role={ctx.role} user={ctx.user} mode={ctx.mode} />
    </AppShell>
  );
}
