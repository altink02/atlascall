import { getAppContext } from "@/auth/app-context";
import { AppShell } from "@/components/app-shell";
import { NumbersClient } from "./numbers-client";

export default async function NumbersPage() {
  const { dict, authMode } = await getAppContext();
  return (
    <AppShell active="/app/numbers">
      <NumbersClient dict={dict} authMode={authMode} />
    </AppShell>
  );
}
