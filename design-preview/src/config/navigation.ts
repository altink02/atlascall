import type { Role } from "../i18n/index";

export type NavItem = { path: string; labelKey: string; icon?: string };
export type NavSection = { sectionKey: string; items: NavItem[] };

export function navForRole(role: Role): NavSection[] {
  if (role === "platform") {
    return [{
      sectionKey: "nav.platform",
      items: [
        { path: "/platform", labelKey: "nav.dashboard" },
        { path: "/platform/approvals", labelKey: "nav.approvals" },
        { path: "/platform/clients", labelKey: "nav.clients" },
        { path: "/platform/users", labelKey: "nav.users" },
        { path: "/profile", labelKey: "nav.profile" },
      ],
    }];
  }

  if (role === "agent") {
    return [
      { sectionKey: "nav.calling", items: [
        { path: "/agent", labelKey: "nav.agent" },
        { path: "/autodialer", labelKey: "nav.autodialer" },
        { path: "/callbacks", labelKey: "nav.callbacks" },
      ]},
      { sectionKey: "nav.data", items: [
        { path: "/leads", labelKey: "nav.leads" },
      ]},
      { sectionKey: "nav.system", items: [
        { path: "/support", labelKey: "nav.support" },
        { path: "/status", labelKey: "nav.status" },
      ]},
    ];
  }

  if (role === "supervisor") {
    return [
      { sectionKey: "nav.home", items: [{ path: "/live", labelKey: "nav.live" }] },
      { sectionKey: "nav.calling", items: [
        { path: "/agent", labelKey: "nav.agent" },
        { path: "/callbacks", labelKey: "nav.callbacks" },
      ]},
      { sectionKey: "nav.data", items: [
        { path: "/leads", labelKey: "nav.leads" },
        { path: "/campaigns", labelKey: "nav.campaigns" },
      ]},
      { sectionKey: "nav.quality", items: [
        { path: "/recordings", labelKey: "nav.recordings" },
        { path: "/reports", labelKey: "nav.reports" },
      ]},
      { sectionKey: "nav.system", items: [
        { path: "/support", labelKey: "nav.support" },
        { path: "/status", labelKey: "nav.status" },
      ]},
    ];
  }

  // admin
  return [
    { sectionKey: "nav.home", items: [{ path: "/", labelKey: "nav.dashboard" }] },
    { sectionKey: "nav.calling", items: [
      { path: "/live", labelKey: "nav.live" },
      { path: "/agent", labelKey: "nav.agent" },
      { path: "/autodialer", labelKey: "nav.autodialer" },
    ]},
    { sectionKey: "nav.data", items: [
      { path: "/leads", labelKey: "nav.leads" },
      { path: "/campaigns", labelKey: "nav.campaigns" },
    ]},
    { sectionKey: "nav.sales", items: [
      { path: "/sales", labelKey: "nav.salesModule" },
      { path: "/reports", labelKey: "nav.reports" },
    ]},
    { sectionKey: "nav.content", items: [{ path: "/scripts", labelKey: "nav.scripts" }] },
    { sectionKey: "nav.quality", items: [
      { path: "/recordings", labelKey: "nav.recordings" },
      { path: "/compliance", labelKey: "nav.compliance" },
    ]},
    { sectionKey: "nav.team", items: [{ path: "/users", labelKey: "nav.users" }] },
    { sectionKey: "nav.telephony", items: [{ path: "/numbers", labelKey: "nav.numbers" }] },
    { sectionKey: "nav.billing", items: [{ path: "/billing", labelKey: "nav.subscription" }] },
    { sectionKey: "nav.system", items: [
      { path: "/integrations", labelKey: "nav.integrations" },
      { path: "/support", labelKey: "nav.support" },
      { path: "/settings", labelKey: "nav.settings" },
      { path: "/status", labelKey: "nav.status" },
    ]},
  ];
}

export function canAccess(role: Role, path: string): boolean {
  const all = navForRole(role).flatMap((s) => s.items.map((i) => i.path));
  if (path === "/profile" || path === "/notifications") return true;
  if (path.startsWith("/leads/import")) return role === "admin" || role === "supervisor";
  return all.some((p) => path === p || (p !== "/" && path.startsWith(p)));
}
