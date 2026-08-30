import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { AppClient } from "./app-client";

export default async function AppHomePage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell active="/app">
      <AppClient />
    </AppShell>
  );
}
