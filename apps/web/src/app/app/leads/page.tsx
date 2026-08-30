import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { LeadsClient } from "./leads-client";

export default async function LeadsPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell active="/app/leads">
      <LeadsClient />
    </AppShell>
  );
}
