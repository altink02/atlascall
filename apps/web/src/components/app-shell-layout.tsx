"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { LanguageSwitcher } from "@/components/language-switcher";
import { RoleSwitcher } from "@/components/role-switcher";
import { DictionaryProvider } from "@/i18n/client-dict";
import type { Dictionary } from "@/i18n/types";
import type { Locale } from "@/i18n/config";
import { type RoleCode } from "@atlascall/rbac";
import type { AuthUser } from "@/auth/get-auth-context";
import type { AuthMode } from "@/auth/session-config";
import { ToastProvider } from "@/components/app-toast";
import { NotificationCenter } from "@/components/notification-center";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BrandWordmark } from "@/components/marketing/brand-wordmark";
import { AGENT_CRITICAL_UI } from "@/lib/telephony/sip-client";
import { visibleAgentBottomNav, visibleNavForRole } from "@/lib/nav/app-nav";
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

export function AppShellLayout({ dict, locale, role, mode = "demo", user = null, active, children }: Props) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const isDemo = mode === "demo";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const navGroups = useMemo(() => visibleNavForRole(role, dict), [role, dict]);
  const agentTabs = useMemo(() => visibleAgentBottomNav(role, dict), [role, dict]);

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
    <DictionaryProvider dict={dict}>
    <div className={`${styles.shell}${role === "AGENT" ? ` ${styles.agentShell}` : ""}${pathname.startsWith("/platform") ? ` ${styles.platformShell}` : ""}`}>
      <a href="#main-content" className={styles.skipLink}>{dict.common.skipToContent}</a>
      {navOpen ? (
        <button
          type="button"
          className={styles.backdrop}
          aria-label={dict.common.closeMenu}
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <aside id="app-nav" className={navOpen ? `${styles.aside} ${styles.asideOpen}` : styles.aside} aria-hidden={!navOpen} data-testid="app-nav">
        <button
          type="button"
          className={styles.drawerClose}
          aria-label={dict.common.closeMenu}
          onClick={() => setNavOpen(false)}
        >
          ×
        </button>
        <div className={styles.workspace}>
          <span className={styles.workspaceMark} aria-hidden="true">A</span>
          <div className={styles.workspaceMeta}>
            <Link href="/" className={styles.workspaceName} onClick={() => setNavOpen(false)}>
              <BrandWordmark variant="compact" />
            </Link>
            <span className={styles.workspaceRole}>{dict.roles[role]}</span>
          </div>
        </div>
        <button type="button" className={styles.cmdHint} tabIndex={-1} aria-hidden="true">
          <span>{dict.common.search}</span>
          <kbd>⌘K</kbd>
        </button>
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

      <main className={styles.main} id="main-content" tabIndex={-1}>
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
          <div className={styles.breadcrumbSlot}>
            <Breadcrumbs dict={dict} />
          </div>
          <span className={`${styles.modeChip}${isDemo ? "" : ` ${styles.modeChipLive}`}`}>
            {isDemo ? dict.common.modeDemo : dict.common.modeLive}
          </span>
          <NotificationCenter mode={mode} />
        </header>
        <div className={styles.content}>
          <div className={styles.contentInner}>
            <ToastProvider>{children}</ToastProvider>
          </div>
        </div>
      </main>

      {role === "AGENT" ? (
        <nav className={styles.agentBottomNav} aria-label={dict.nav.application} data-testid={AGENT_CRITICAL_UI.bottomNav}>
          {agentTabs.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              data-nav-id={item.id}
              className={pathname === item.href || pathname.startsWith(`${item.href}/`) ? `${styles.bottomNavItem} ${styles.bottomNavActive}` : styles.bottomNavItem}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
    </DictionaryProvider>
  );
}
