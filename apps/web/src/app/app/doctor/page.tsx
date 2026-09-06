import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { DoctorClient } from "./doctor-client";

export default async function DoctorPage() {
  const { authMode } = await getAppContext();
  return (
    <AppShell active="/app/doctor">
      <DoctorClient authMode={authMode} />
    </AppShell>
  );
}
