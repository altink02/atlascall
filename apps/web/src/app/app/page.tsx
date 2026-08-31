import { getAppContext } from "@/auth/app-context";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { AppClient } from "./app-client";

export default async function AppHomePage() {
  const { authMode, role } = await getAppContext();
  if (role === "SUPERVISOR") redirect("/app/live");
  return (
    <AppShell active="/app">
      <AppClient authMode={authMode} />
    </AppShell>
  );
}
