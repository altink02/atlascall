import { redirect } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { can } from "@atlascall/rbac";
import { IntegrationsClient } from "./integrations-client";
import shared from "@/components/module-page.module.css";

export default async function IntegrationsAdminPage() {
  const { dict, role, authMode } = await getAppContext();
  if (!can(role, "platform.integrations.manage") && !can(role, "tenant.telephony.manage")) {
    redirect("/app");
  }

  const canManagePlatform = can(role, "platform.integrations.manage");

  return (
    <AppShell active="/app/admin/integrations">
      <div className={shared.page} style={{ marginBottom: "0.5rem" }}>
        <p className={shared.bannerLive}>
          For SIP trunk testing, open{" "}
          <Link href="/app/integrations/telephony">Telephony integrations</Link>.
        </p>
      </div>
      {canManagePlatform ? (
        <IntegrationsClient dict={dict} authMode={authMode} />
      ) : (
        <div className={shared.page}>
          <p className={shared.heroLead}>
            Platform catalog management requires platform admin. Continue with{" "}
            <Link href="/app/integrations/telephony">telephony integrations</Link>.
          </p>
        </div>
      )}
    </AppShell>
  );
}
