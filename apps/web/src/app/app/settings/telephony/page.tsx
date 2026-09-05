import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { SettingsTelephonyClient } from "./telephony-client";

export default async function SettingsTelephonyPage() {
  await getAppContext();
  return (
    <AppShell active="/app/settings">
      <SettingsTelephonyClient />
    </AppShell>
  );
}
