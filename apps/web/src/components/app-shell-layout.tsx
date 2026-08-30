"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

export function AppShellLayout({ dict, locale, role, mode = "demo", user = null, active, children }: Props) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const isDemo = mode === "demo";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const items = navForRole(role).map((id) => ({
    id,
    href: HREF[id],
    label: labelFor(dict, id),
  }));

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

      <aside className={navOpen ? `${styles.aside} ${styles.asideOpen}` : styles.aside} aria-hidden={!navOpen && undefined}>
        <Link href="/" className={styles.brand} onClick={() => setNavOpen(false)}>
          {dict.brand}
        </Link>
        <div className={styles.roleBadge}>{dict.roles[role]}</div>
        {isDemo ? <p className={styles.banner}>{dict.common.demoBanner}</p> : null}
        {!isDemo && user ? (
          <p className={styles.userBadge}>{user.name} · {user.email}</p>
        ) : null}
        <nav aria-label={dict.nav.application}>
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active === item.href ? "page" : undefined}
              onClick={() => setNavOpen(false)}
            >
              {item.label}
            </Link>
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
        </header>
        <div className={styles.content}>
          <DictionaryProvider dict={dict}>{children}</DictionaryProvider>
        </div>
      </main>
    </div>
  );
}
