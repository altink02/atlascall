import type { Dictionary } from "@/i18n/types";
import type { NavItemId, RoleCode } from "@atlascall/rbac";
import { navForRole } from "@atlascall/rbac";
import { appHref, type AppBasePath } from "./app-base-path";

/** Logical paths relative to /app (without base). */
export const NAV_PATH: Record<NavItemId, string> = {
  dashboard: "",
  autodialer: "/autodialer",
  agent: "/agent",
  leads: "/leads",
  campaigns: "/campaigns",
  live: "/live",
  callbacks: "/callbacks",
  recordings: "/recordings",
  sales: "/sales",
  reports: "/reports",
  compliance: "/compliance",
  numbers: "/numbers",
  billing: "/billing",
  integrations: "/integrations/telephony",
  platform: "/platform",
  support: "/support",
  users: "/users",
  scripts: "/scripts",
  status: "/health",
  calls: "/calls",
  teams: "/teams",
  settings: "/settings",
};

/** @deprecated prefer NAV_PATH + appHref; kept for tests expecting /app prefixes */
export const NAV_HREF: Record<NavItemId, string> = Object.fromEntries(
  (Object.keys(NAV_PATH) as NavItemId[]).map((id) => [
    id,
    id === "platform" || id === "status"
      ? NAV_PATH[id]
      : `/app${NAV_PATH[id] || ""}` || "/app",
  ]),
) as Record<NavItemId, string>;

/**
 * Sidebar IA inspired by VICIdial-style object groups:
 * Calling → Lists/Campaigns → People → Carriers → Insights → Account.
 */
export const NAV_GROUPS: Record<
  RoleCode,
  { labelKey: keyof Dictionary["nav"]; items: NavItemId[] }[]
> = {
  PLATFORM_SUPER_ADMIN: [
    { labelKey: "groupPlatform", items: ["platform", "dashboard"] },
    { labelKey: "groupCalling", items: ["agent", "autodialer", "live", "calls", "callbacks"] },
    { labelKey: "groupData", items: ["leads", "campaigns", "scripts"] },
    { labelKey: "groupTelephony", items: ["integrations", "numbers"] },
    { labelKey: "groupInsights", items: ["reports", "recordings"] },
    { labelKey: "groupAccount", items: ["billing", "compliance", "settings", "status"] },
  ],
  TENANT_ADMIN: [
    { labelKey: "groupOperations", items: ["dashboard"] },
    { labelKey: "groupCalling", items: ["agent", "autodialer", "live", "calls", "callbacks"] },
    { labelKey: "groupData", items: ["leads", "campaigns", "scripts"] },
    { labelKey: "groupPeople", items: ["users", "teams"] },
    { labelKey: "groupTelephony", items: ["integrations", "numbers"] },
    { labelKey: "groupInsights", items: ["reports", "recordings", "sales"] },
    { labelKey: "groupAccount", items: ["support", "billing", "compliance", "settings", "status"] },
  ],
  SUPERVISOR: [
    { labelKey: "groupOperations", items: ["dashboard", "live"] },
    { labelKey: "groupCalling", items: ["agent", "autodialer", "calls", "callbacks"] },
    { labelKey: "groupData", items: ["leads", "campaigns", "scripts"] },
    { labelKey: "groupPeople", items: ["teams"] },
    { labelKey: "groupInsights", items: ["reports", "recordings"] },
    { labelKey: "groupAccount", items: ["support", "settings", "status"] },
  ],
  AGENT: [
    { labelKey: "groupCalling", items: ["agent", "autodialer", "callbacks", "calls"] },
    { labelKey: "groupData", items: ["leads"] },
    { labelKey: "groupAccount", items: ["support", "settings", "status"] },
  ],
  VIEWER: [
    { labelKey: "groupOperations", items: ["dashboard", "live", "calls"] },
    { labelKey: "groupInsights", items: ["recordings", "reports"] },
    { labelKey: "groupAccount", items: ["billing", "settings", "status"] },
  ],
};

export const AGENT_BOTTOM_NAV: NavItemId[] = ["agent", "autodialer", "callbacks", "leads"];

/** Alias kept for contract tests — same as AGENT_BOTTOM_NAV. */
export const AGENT_CRITICAL_NAV = AGENT_BOTTOM_NAV;

export function labelForNav(dict: Dictionary, id: NavItemId): string {
  const map: Partial<Record<NavItemId, string>> = {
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
    scripts: dict.nav.scripts,
    status: dict.nav.status,
    calls: dict.nav.calls ?? "Calls",
    teams: dict.nav.teams ?? "Teams",
    settings: dict.nav.settings ?? "Settings",
  };
  return map[id] ?? id;
}

export type VisibleNavItem = { id: NavItemId; href: string; label: string };
export type VisibleNavGroup = { label: string; items: VisibleNavItem[] };

function hrefFor(id: NavItemId, basePath: AppBasePath): string {
  if (id === "platform") return "/platform";
  if (id === "status") return "/health";
  return appHref(basePath, NAV_PATH[id] || "/");
}

export function visibleNavForRole(
  role: RoleCode,
  dict: Dictionary,
  basePath: AppBasePath = "/app",
): VisibleNavGroup[] {
  const allowed = new Set(navForRole(role));
  return NAV_GROUPS[role]
    .map((g) => ({
      label: String(dict.nav[g.labelKey] ?? g.labelKey),
      items: g.items
        .filter((id) => allowed.has(id))
        .map((id) => ({
          id,
          href: hrefFor(id, basePath),
          label: labelForNav(dict, id),
        })),
    }))
    .filter((g) => g.items.length > 0);
}

export function visibleAgentBottomNav(
  role: RoleCode,
  dict: Dictionary,
  basePath: AppBasePath = "/app",
): VisibleNavItem[] {
  if (role !== "AGENT") return [];
  const allowed = new Set(navForRole(role));
  return AGENT_BOTTOM_NAV.filter((id) => allowed.has(id)).map((id) => ({
    id,
    href: hrefFor(id, basePath),
    label: labelForNav(dict, id),
  }));
}
