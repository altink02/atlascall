import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { AppClient } from "./app-client";

export default async function AppHomePage() {
  const { authMode, role, basePath } = await getAppContext();
  return (
    <AppShell active="/app">
      <AppClient authMode={authMode} role={role} basePath={basePath} />
    </AppShell>
  );
}
