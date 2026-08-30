import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { ScriptsClient } from "./scripts-client";

export default async function ScriptsPage() {
  const { dict, authMode } = await getAppContext();
  return (
    <AppShell active="/app/scripts">
      <ScriptsClient dict={dict} authMode={authMode} />
    </AppShell>
  );
}
