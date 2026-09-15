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
import { appHref, detectBasePathFromPathname, type AppBasePath } from "@/lib/nav/app-base-path";
import { OpsStatusBanners } from "@/components/ops-status-banners";
import styles from "./app-shell.module.css";

const PORTFOLIO_REPOSITORY_URL = "https://github.com/ulasmango-cmd/atlascall-portfolio";

type Props = {
  dict: Dictionary;
  locale: Locale;
  role: RoleCode;
  mode?: AuthMode;
  user?: AuthUser | null;
  basePath?: AppBasePath;
  active?: string | undefined;
  children: React.ReactNode;
};

export function AppShellLayout({
  dict,
  locale,
  role,
  mode = "demo",
  user = null,
  basePath: basePathProp,
  active,
  children,
}: Props) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [supportTarget, setSupportTarget] = useState<string | null>(null);
  const basePath = basePathProp ?? detectBasePathFromPathname(pathname);
  const isDemo = mode === "demo" || basePath === "/demo/app";

  useEffect(() => {
    const match = document.cookie.match(/(?:^|; )atlascall_support_mode=([^;]*)/);
    setSupportTarget(match?.[1] ? decodeURIComponent(match[1]) : null);
  }, [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  async function exitSupport() {
    await fetch("/api/auth/exit-support", { method: "POST" });
    window.location.href = "/platform";
  }

  const navGroups = useMemo(
    () => visibleNavForRole(role, dict, basePath),
    [role, dict, basePath],
  );
  const agentTabs = useMemo(
    () => visibleAgentBottomNav(role, dict, basePath),
    [role, dict, basePath],
  );

  useEffect(() => {
    setNavOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = navOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [navOpen]);

  const settingsHref = appHref(basePath, "/settings");
  const profileHref = appHref(basePath, "/settings/profile");
  const securityHref = appHref(basePath, "/settings/security");

  return (
    <DictionaryProvider dict={dict}>
    <div className={`${styles.shell}${role === "AGENT" ? ` ${styles.agentShell}` : ""}${pathname.startsWith("/platform") ? ` ${styles.platformShell}` : ""}`}>
      <a href="#main-content" className={styles.skipLink}>{dict.common.skipToContent}</a>
      {supportTarget ? (
        <div
          role="status"
          style={{
            background: "#7c2d12",
            color: "#fff7ed",
            padding: "0.55rem 1rem",
            display: "flex",
            gap: "0.75rem",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            fontSize: "0.9rem",
          }}
        >
          <span>
            Support mode — viewing as <strong>{supportTarget === "1" ? "tenant user" : supportTarget}</strong>. Dangerous
            billing/admin actions are blocked.
          </span>
          <button type="button" className={styles.btnGhost} onClick={() => void exitSupport()} style={{ color: "inherit", borderColor: "currentColor" }}>
            Exit support mode
          </button>
        </div>
      ) : null}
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
        {isDemo ? <p className={styles.banner} data-testid="demo-banner">{dict.common.demoBanner}</p> : null}
        {!isDemo && user ? (
          <p className={styles.userBadge}>{user.name} · {user.email}</p>
        ) : null}
        <nav aria-label={dict.nav.application}>
          {navGroups.map((group) => (
            <div key={group.label} className={styles.navGroup}>
              <p className={styles.navGroupLabel}>{group.label}</p>
              {group.items.map((item) => {
                const isActive =
                  active === item.href ||
                  pathname === item.href ||
                  (item.href !== "/app" &&
                    item.href !== "/demo/app" &&
                    pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setNavOpen(false)}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className={styles.asideFooter}>
          {isDemo ? (
            <RoleSwitcher role={role} label={dict.common.viewAs} roleLabels={dict.roles} />
          ) : null}
          <LanguageSwitcher locale={locale} label={dict.language} />
          <a
            className={styles.portfolioLink}
            href={PORTFOLIO_REPOSITORY_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub portfolio
          </a>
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
          {isDemo ? (
            <span className={styles.modeChip}>{dict.common.modeDemo}</span>
          ) : (
            <span className={`${styles.modeChip} ${styles.modeChipLive}`}>{dict.common.modeLive}</span>
          )}
          <NotificationCenter mode={mode} />
          <div className={styles.userMenuWrap}>
            <button
              type="button"
              className={styles.userMenuBtn}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              {user?.name ?? dict.nav.profile}
            </button>
            {menuOpen ? (
              <div className={styles.userMenu} role="menu">
                <Link href={profileHref} role="menuitem" onClick={() => setMenuOpen(false)}>
                  {dict.nav.profile}
                </Link>
                <Link href={settingsHref} role="menuitem" onClick={() => setMenuOpen(false)}>
                  {dict.nav.settings}
                </Link>
                <Link href={appHref(basePath, "/doctor")} role="menuitem" onClick={() => setMenuOpen(false)}>
                  Doctor
                </Link>
                <Link href={securityHref} role="menuitem" onClick={() => setMenuOpen(false)}>
                  {dict.nav.settings} · Security
                </Link>
                {!isDemo ? (
                  <button type="button" role="menuitem" className={styles.logoutMenuItem} onClick={logout}>
                    {dict.common.signOut}
                  </button>
                ) : (
                  <Link href="/login" role="menuitem" onClick={() => setMenuOpen(false)}>
                    {dict.common.signIn ?? "Sign in"}
                  </Link>
                )}
              </div>
            ) : null}
          </div>
        </header>
        <div className={styles.content}>
          <div className={styles.contentInner}>
            <OpsStatusBanners mode={mode} role={role} />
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
