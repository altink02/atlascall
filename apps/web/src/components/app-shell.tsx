import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { RoleSwitcher } from "@/components/role-switcher";
import { DictionaryProvider } from "@/i18n/client-dict";
import type { Dictionary } from "@/i18n/types";
import type { Locale } from "@/i18n/config";
import {
  navForRole,
  type NavItemId,
  type RoleCode,
} from "@atlascall/rbac";
import styles from "./app-shell.module.css";

type Props = {
  dict: Dictionary;
  locale: Locale;
  role: RoleCode;
  active?: string;
  children: React.ReactNode;
};

const HREF: Record<NavItemId, string> = {
  dashboard: "/app",
  autodialer: "/app/autodialer",
  agent: "/app/agent",
  leads: "/app/leads",
  campaigns: "/app/campaigns",
  live: "/app/live",
  callbacks: "/app/callbacks",
  recordings: "/app/recordings",
  sales: "/app/sales",
  reports: "/app/reports",
  compliance: "/app/compliance",
  numbers: "/app/numbers",
  billing: "/app/billing",
  integrations: "/app/admin/integrations",
  platform: "/platform",
  users: "/app/users",
  scripts: "/app/scripts",
  status: "/health",
};

function labelFor(dict: Dictionary, id: NavItemId): string {
  const map: Record<NavItemId, string> = {
    dashboard: dict.nav.dashboard,
    autodialer: dict.nav.autodialer,
    agent: dict.nav.agentDesktop,
    leads: dict.nav.leads,
    campaigns: dict.nav.campaigns,
    live: dict.nav.live,
    callbacks: dict.nav.callbacks,
    recordings: dict.nav.recordings,
    sales: dict.nav.sales,
    reports: dict.nav.reports,
    compliance: dict.nav.compliance,
    numbers: dict.nav.numbers,
    billing: dict.nav.billing,
    integrations: dict.nav.integrations,
    platform: dict.nav.platform,
    users: dict.nav.users,
    scripts: dict.nav.scripts ?? "Scripts",
    status: dict.nav.status,
  };
  return map[id];
}

export function AppShell({ dict, locale, role, active, children }: Props) {
  const items = navForRole(role).map((id) => ({
    id,
    href: HREF[id],
    label: labelFor(dict, id),
  }));

  return (
    <div className={styles.shell}>
      <aside className={styles.aside}>
        <Link href="/" className={styles.brand}>
          {dict.brand}
        </Link>
        <div className={styles.roleBadge}>{dict.roles[role]}</div>
        <p className={styles.banner}>{dict.common.demoBanner}</p>
        <nav aria-label={dict.nav.application}>
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active === item.href ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className={styles.asideFooter}>
          <RoleSwitcher role={role} label={dict.common.viewAs} roleLabels={dict.roles} />
          <LanguageSwitcher locale={locale} label={dict.language} />
          <p className={styles.asideNote}>{dict.app.demoNote}</p>
        </div>
      </aside>
      <main className={styles.main}>
        <header className={styles.pageHead}>
          <p className={styles.crumb}>
            {dict.brand} · {dict.roles[role]}
          </p>
        </header>
        <div className={styles.content}>
          <DictionaryProvider dict={dict}>{children}</DictionaryProvider>
        </div>
      </main>
    </div>
  );
}
