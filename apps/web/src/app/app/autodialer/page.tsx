import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { AutodialerClient } from "./autodialer-client";

export default async function AutodialerPage() {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/autodialer">
      <AutodialerClient />
    </AppShell>
  );
}
