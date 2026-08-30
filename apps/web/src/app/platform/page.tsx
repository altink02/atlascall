import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { isPlatformRole } from "@atlascall/rbac";
import { ModulePageHeader } from "@/components/module-page-header";
import shared from "@/components/module-page.module.css";
import { PlatformConsole } from "./platform-console";

export default async function PlatformPage() {
  const { dict, role, authMode } = await getAppContext();
  if (!isPlatformRole(role)) {
    redirect("/app");
  }

  return (
    <AppShell active="/platform">
      <div className={shared.page}>
        <ModulePageHeader
          eyebrow={dict.platform.eyebrow}
          title={dict.platform.title}
          lead={dict.platform.lead}
        />
        <PlatformConsole dict={dict} authMode={authMode} />
      </div>
    </AppShell>
  );
}
