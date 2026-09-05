import { getAppContext } from "@/auth/app-context";
import { AppShellLayout } from "./app-shell-layout";

type Props = {
  active?: string;
  children: React.ReactNode;
};

export async function AppShell({ active, children }: Props) {
  const { locale, dict, role, mode, user, basePath } = await getAppContext();
  return (
    <AppShellLayout
      dict={dict}
      locale={locale}
      role={role}
      mode={mode}
      user={user}
      basePath={basePath}
      active={active}
    >
      {children}
    </AppShellLayout>
  );
}
