"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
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
import type { AuthUser } from "@/auth/get-auth-context";
import type { AuthMode } from "@/auth/session-config";
import { ToastProvider } from "@/components/app-toast";
import { NotificationCenter } from "@/components/notification-center";
import styles from "./app-shell.module.css";

type Props = {
  dict: Dictionary;
  locale: Locale;
  role: RoleCode;
  mode?: AuthMode;
  user?: AuthUser | null;
  active?: string | undefined;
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
  support: "/app/support",
  users: "/app/users",
  scripts: "/app/scripts",
  status: "/health",
};

const GROUPS: Record<RoleCode, { labelKey: keyof Dictionary["nav"]; items: NavItemId[] }[]> = {
  PLATFORM_SUPER_ADMIN: [
    { labelKey: "groupPlatform", items: ["platform", "integrations"] },
    { labelKey: "groupOperations", items: ["dashboard", "live", "recordings", "reports"] },
    { labelKey: "groupAccount", items: ["numbers", "billing", "compliance", "status"] },
  ],
  TENANT_ADMIN: [
    { labelKey: "groupOperations", items: ["dashboard"] },
    { labelKey: "groupCalling", items: ["agent", "autodialer", "live", "callbacks"] },
    { labelKey: "groupData", items: ["leads", "campaigns"] },
    { labelKey: "groupManagement", items: ["users", "scripts", "sales", "reports", "recordings"] },
    { labelKey: "groupAccount", items: ["support", "numbers", "billing", "compliance", "status"] },
  ],
  SUPERVISOR: [
    { labelKey: "groupOperations", items: ["dashboard", "live"] },
    { labelKey: "groupCalling", items: ["agent", "callbacks"] },
    { labelKey: "groupData", items: ["leads", "campaigns"] },
    { labelKey: "groupManagement", items: ["scripts", "reports", "recordings", "support", "status"] },
  ],
  AGENT: [
    { labelKey: "groupCalling", items: ["agent", "autodialer", "callbacks"] },
    { labelKey: "groupData", items: ["leads", "dashboard"] },
    { labelKey: "groupAccount", items: ["support", "status"] },
  ],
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
    support: dict.nav.support,
    users: dict.nav.users,
    scripts: dict.nav.scripts ?? "Scripts",
    status: dict.nav.status,
  };
  return map[id];
}

export function AppShellLayout({ dict, locale, role, mode = "demo", user = null, active, children }: Props) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const isDemo = mode === "demo";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const allowed = new Set(navForRole(role));
  const navGroups = useMemo(() => {
    return GROUPS[role]
      .map((g) => ({
        label: dict.nav[g.labelKey],
        items: g.items.filter((id) => allowed.has(id)).map((id) => ({
          id,
          href: HREF[id],
          label: labelFor(dict, id),
        })),
      }))
      .filter((g) => g.items.length > 0);
  }, [role, dict, allowed]);

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = navOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [navOpen]);

  return (
    <div className={styles.shell}>
      {navOpen ? (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Close menu"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <aside id="app-nav" className={navOpen ? `${styles.aside} ${styles.asideOpen}` : styles.aside} aria-hidden={!navOpen && undefined}>
        <Link href="/" className={styles.brand} onClick={() => setNavOpen(false)}>
          {dict.brand}
        </Link>
        <div className={styles.roleBadge}>{dict.roles[role]}</div>
        {isDemo ? <p className={styles.banner}>{dict.common.demoBanner}</p> : null}
        {!isDemo && user ? (
          <p className={styles.userBadge}>{user.name} · {user.email}</p>
        ) : null}
        <nav aria-label={dict.nav.application}>
          {navGroups.map((group) => (
            <div key={group.label} className={styles.navGroup}>
              <p className={styles.navGroupLabel}>{group.label}</p>
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active === item.href ? "page" : undefined}
                  onClick={() => setNavOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className={styles.asideFooter}>
          {isDemo ? (
            <RoleSwitcher role={role} label={dict.common.viewAs} roleLabels={dict.roles} />
          ) : (
            <button type="button" className={styles.logoutBtn} onClick={logout}>
              {dict.common.signOut}
            </button>
          )}
          <LanguageSwitcher locale={locale} label={dict.language} />
          {isDemo ? <p className={styles.asideNote}>{dict.app.demoNote}</p> : null}
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.pageHead}>
          <button
            type="button"
            className={styles.menuBtn}
            aria-expanded={navOpen}
            aria-controls="app-nav"
            onClick={() => setNavOpen((open) => !open)}
          >
            <span className={styles.menuIcon} aria-hidden="true" />
            <span>{navOpen ? dict.common.closeMenu : dict.nav.application}</span>
          </button>
          <p className={styles.crumb}>
            {dict.brand} · {isDemo ? dict.common.demoBanner : user?.name ?? dict.roles[role]}
          </p>
          <NotificationCenter mode={mode} />
        </header>
        <div className={styles.content}>
          <div className={styles.contentInner}>
            <DictionaryProvider dict={dict}>
              <ToastProvider>{children}</ToastProvider>
            </DictionaryProvider>
          </div>
        </div>
      </main>
    </div>
  );
}
