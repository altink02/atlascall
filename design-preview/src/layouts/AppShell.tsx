import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import type { Locale, Role } from "../i18n/index";
import { t } from "../i18n/index";
import { navForRole } from "../config/navigation";
import { NOTIFICATIONS } from "../data/mock";
import { Breadcrumbs } from "../components/Breadcrumbs";

type Props = {
  role: Role;
  locale: Locale;
  onRole: (r: Role) => void;
  onLocale: (l: Locale) => void;
};

const AGENT_BOTTOM_NAV = [
  { path: "/agent", labelKey: "nav.agent" },
  { path: "/autodialer", labelKey: "nav.autodialer" },
  { path: "/callbacks", labelKey: "nav.callbacks" },
  { path: "/leads", labelKey: "nav.leads" },
];

export function AppShell({ role, locale, onRole, onLocale }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const navigate = useNavigate();
  const nav = navForRole(role);
  const unread = NOTIFICATIONS.filter((n) => n.unread).length;
  const isPlatform = role === "platform";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setCmdkOpen(true); }
      if (e.key === "Escape") { setCmdkOpen(false); setNotifOpen(false); setMobileOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const switchRole = (r: Role) => {
    onRole(r);
    if (r === "platform") navigate("/platform");
    else if (r === "agent") navigate("/agent");
    else if (r === "supervisor") navigate("/live");
    else navigate("/");
  };

  const cmdkItems = [
    { label: "Go to Agent desk", path: "/agent" },
    { label: "Go to Leads", path: "/leads" },
    { label: "Go to Callbacks", path: "/callbacks" },
    { label: "Go to Live wallboard", path: "/live" },
    { label: "Go to Campaigns", path: "/campaigns" },
  ];

  return (
    <div className={`shell${isPlatform ? " platform-shell" : ""}`}>
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <aside className={`sidebar${collapsed ? " collapsed" : ""}${mobileOpen ? " open" : ""}`} aria-label="Main navigation">
        <div className="brand">
          <div className="brand-mark">{isPlatform ? "P" : "AC"}</div>
          <div className="org-meta">
            <div className="brand-name">{isPlatform ? "AtlasCall Platform" : "AtlasCall"}</div>
            <div className="org-sub">
              {isPlatform ? "Super admin console" : "Demo Call Center Paris"}
            </div>
          </div>
        </div>
        <div className="nav-scroll">
          {nav.map((section) => (
            <div key={section.sectionKey}>
              <div className="nav-section">{t(locale, section.sectionKey)}</div>
              {section.items.map((item) => (
                <NavLink
                  key={item.path + item.labelKey}
                  to={item.path}
                  end={item.path === "/" || item.path === "/platform" || item.path === "/live"}
                  className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
                  onClick={() => setMobileOpen(false)}
                >
                  <span className="nav-label">{t(locale, item.labelKey)}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </div>
        <div className="sidebar-foot">
          <button type="button" className="btn btn-ghost btn-sm sidebar-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? "→" : "←"}
          </button>
        </div>
      </aside>

      {mobileOpen ? <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" /> : null}

      <div className="main">
        <div className="preview-ribbon">
          <span><strong>Design prototype v3</strong> — isolated research demo</span>
          <span>22+ products studied · agent-first iteration</span>
        </div>
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="btn btn-ghost btn-sm mobile-menu-btn" aria-label="Open menu" onClick={() => setMobileOpen(true)}>☰</button>
            <Breadcrumbs locale={locale} />
          </div>
          <div className="topbar-right">
            <button type="button" className="btn btn-secondary btn-sm kbd-hint" onClick={() => setCmdkOpen(true)} aria-label="Command palette">
              <kbd>⌘</kbd><kbd>K</kbd>
            </button>
            <span className="chip status-chip"><span className="dot" /> Mock telephony</span>
            {(["en", "fr", "sq"] as Locale[]).map((l) => (
              <button key={l} type="button" className={`chip lang-chip${locale === l ? " active" : ""}`} onClick={() => onLocale(l)} aria-pressed={locale === l}>{l.toUpperCase()}</button>
            ))}
            {(["admin", "supervisor", "agent", "platform"] as Role[]).map((r) => (
              <button key={r} type="button" className={`chip role-chip${role === r ? " active" : ""}`} onClick={() => switchRole(r)} aria-pressed={role === r}>
                {r}
              </button>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNotifOpen(true)} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
              {unread > 0 ? <span className="notif-badge">{unread}</span> : null}
              Alerts
            </button>
            <NavLink to="/profile" className="btn btn-ghost btn-sm">Profile</NavLink>
          </div>
        </header>
        <main className={`content${role === "agent" ? " agent-content" : ""}`} id="main-content" tabIndex={-1}>
          <Outlet context={{ role, locale }} />
        </main>
      </div>

      {role === "agent" ? (
        <nav className="agent-bottom-nav" aria-label="Agent quick navigation">
          {AGENT_BOTTOM_NAV.map((item) => (
            <NavLink key={item.path} to={item.path} className={({ isActive }) => `bottom-nav-item${isActive ? " active" : ""}`}>
              {t(locale, item.labelKey)}
            </NavLink>
          ))}
        </nav>
      ) : null}

      {notifOpen ? (
        <>
          <div className="drawer-overlay" onClick={() => setNotifOpen(false)} />
          <div className="drawer" role="dialog" aria-label="Notifications">
            <div className="drawer-head">
              <span>Alerts & updates</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNotifOpen(false)}>Close</button>
            </div>
            <div className="drawer-body">
              {NOTIFICATIONS.map((n) => (
                <div key={n.id} className={`notif-item${n.unread ? " unread" : ""}`}>
                  <div className="notif-type">{n.type}</div>
                  <div className="notif-title">{n.title}</div>
                  <div className="notif-body">{n.body}</div>
                  <div className="notif-time">{n.time}</div>
                </div>
              ))}
              <NavLink to="/notifications" className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => setNotifOpen(false)}>View all alerts</NavLink>
            </div>
          </div>
        </>
      ) : null}

      {cmdkOpen ? (
        <div className="cmdk-overlay" onClick={() => setCmdkOpen(false)} role="presentation">
          <div className="cmdk" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Command palette">
            <input placeholder="Jump to module…" autoFocus aria-label="Search modules" />
            <div className="cmdk-list">
              {cmdkItems.map((item) => (
                <button key={item.path} type="button" className="cmdk-item" style={{ width: "100%", border: "none", background: "none", textAlign: "left" }}
                  onClick={() => { navigate(item.path); setCmdkOpen(false); }}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export type ShellContext = { role: Role; locale: Locale };
