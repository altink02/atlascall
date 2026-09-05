import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SalesClient } from "./sales-client";

export default async function SalesPage() {
  const { authMode } = await getAppContext();
  return (
    <AppShell active="/app/sales">
      <SalesClient authMode={authMode} />
    </AppShell>
  );
}
