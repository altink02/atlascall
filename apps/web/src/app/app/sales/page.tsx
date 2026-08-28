import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SalesClient } from "./sales-client";

export default async function SalesPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/sales">
      <SalesClient />
    </AppShell>
  );
}
