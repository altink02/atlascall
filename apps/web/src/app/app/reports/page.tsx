import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { ReportsClient } from "./reports-client";

export default async function ReportsPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/reports">
      <ReportsClient />
    </AppShell>
  );
}
