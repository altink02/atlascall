import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { AgentClient } from "./agent-client";

export default async function AgentPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell active="/app/agent">
      <AgentClient locale={locale} dict={dict} role={role} />
    </AppShell>
  );
}
