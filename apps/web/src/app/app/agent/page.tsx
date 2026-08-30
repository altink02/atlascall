import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { AppShell } from "@/components/app-shell";
import { AgentClient } from "./agent-client";

export default async function AgentPage() {
  const { locale, dict, role, authMode } = await getAppContext();
  if (!can(role, "agent.desktop")) {
    redirect("/app");
  }
  return (
    <AppShell active="/app/agent">
      <Suspense fallback={null}>
        <AgentClient locale={locale} dict={dict} role={role} authMode={authMode} />
      </Suspense>
    </AppShell>
  );
}
