import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { LiveClient } from "./live-client";

export default async function LivePage() {
  const { authMode } = await getAppContext();
  return (
    <AppShell active="/app/live">
      <LiveClient authMode={authMode} />
    </AppShell>
  );
}
