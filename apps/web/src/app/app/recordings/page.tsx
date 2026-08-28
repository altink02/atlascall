import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { RecordingsClient } from "./recordings-client";

export default async function RecordingsPage() {
  const { locale, dict, role } = await getAppContext();
  if (!can(role, "ops.recordings.review")) {
    redirect("/app");
  }

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/recordings">
      <RecordingsClient locale={locale} />
    </AppShell>
  );
}
