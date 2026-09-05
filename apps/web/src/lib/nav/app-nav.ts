import type { Dictionary } from "@/i18n/types";
import type { NavItemId, RoleCode } from "@atlascall/rbac";
import { navForRole } from "@atlascall/rbac";

export const NAV_HREF: Record<NavItemId, string> = {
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

export const NAV_GROUPS: Record<
  RoleCode,
  { labelKey: keyof Dictionary["nav"]; items: NavItemId[] }[]
> = {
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
    { labelKey: "groupCalling", items: ["agent", "autodialer", "callbacks"] },
    { labelKey: "groupData", items: ["leads", "campaigns"] },
    { labelKey: "groupManagement", items: ["scripts", "reports", "recordings", "support", "status"] },
  ],
  AGENT: [
    { labelKey: "groupCalling", items: ["agent", "autodialer", "callbacks"] },
    { labelKey: "groupData", items: ["leads"] },
    { labelKey: "groupAccount", items: ["support", "status"] },
  ],
};

export const AGENT_BOTTOM_NAV: NavItemId[] = ["agent", "autodialer", "callbacks", "leads"];

export const AGENT_CRITICAL_NAV: NavItemId[] = ["agent", "autodialer", "callbacks", "leads"];

export function labelForNav(dict: Dictionary, id: NavItemId): string {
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
    scripts: dict.nav.scripts,
    status: dict.nav.status,
  };
  return map[id];
}

export type VisibleNavItem = { id: NavItemId; href: string; label: string };
export type VisibleNavGroup = { label: string; items: VisibleNavItem[] };

export function visibleNavForRole(role: RoleCode, dict: Dictionary): VisibleNavGroup[] {
  const allowed = new Set(navForRole(role));
  return NAV_GROUPS[role]
    .map((g) => ({
      label: String(dict.nav[g.labelKey]),
      items: g.items
        .filter((id) => allowed.has(id))
        .map((id) => ({
          id,
          href: NAV_HREF[id],
          label: labelForNav(dict, id),
        })),
    }))
    .filter((g) => g.items.length > 0);
}

export function visibleAgentBottomNav(role: RoleCode, dict: Dictionary): VisibleNavItem[] {
  if (role !== "AGENT") return [];
  const allowed = new Set(navForRole(role));
  return AGENT_BOTTOM_NAV.filter((id) => allowed.has(id)).map((id) => ({
    id,
    href: NAV_HREF[id],
    label: labelForNav(dict, id),
  }));
}
