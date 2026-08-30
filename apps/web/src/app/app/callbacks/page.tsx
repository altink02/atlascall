import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { CallbacksClient } from "./callbacks-client";

export default async function CallbacksPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell active="/app/callbacks">
      <CallbacksClient />
    </AppShell>
  );
}
