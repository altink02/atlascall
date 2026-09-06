/** Role / permission matrix for platform + tenant scopes.
 *
 * Inspired by VICIdial user levels (see docs/ROLE_ACCESS_MATRIX.md):
 * - AGENT ≈ Level 1 — agent desktop only
 * - SUPERVISOR ≈ Level 7 — live ops, QA, reports, coaching
 * - TENANT_ADMIN ≈ Level 8 — full tenant admin (users, campaigns, billing)
 * - PLATFORM_SUPER_ADMIN ≈ Level 9 — cross-tenant platform control
 */

export type RoleCode =
  | "PLATFORM_SUPER_ADMIN"
  | "TENANT_ADMIN"
  | "SUPERVISOR"
  | "AGENT"
  | "VIEWER";

export type Permission =
  | "platform.tenants.manage"
  | "platform.billing.manage"
  | "platform.integrations.manage"
  | "platform.numbers.global"
  | "platform.reports.cross_tenant"
  | "tenant.users.manage"
  | "tenant.campaigns.manage"
  | "tenant.leads.manage"
  | "tenant.numbers.assign"
  | "tenant.billing.view"
  | "tenant.settings.manage"
  | "tenant.teams.manage"
  | "tenant.telephony.manage"
  | "ops.live.view"
  | "ops.recordings.review"
  | "ops.qa.score"
  | "ops.calls.view"
  | "agent.desktop"
  | "agent.autodial"
  | "agent.callbacks.own"
  | "agent.dial"
  | "reports.tenant";

const ALL_PLATFORM: Permission[] = [
  "platform.tenants.manage",
  "platform.billing.manage",
  "platform.integrations.manage",
  "platform.numbers.global",
  "platform.reports.cross_tenant",
  "tenant.users.manage",
  "tenant.campaigns.manage",
  "tenant.leads.manage",
  "tenant.numbers.assign",
  "tenant.billing.view",
  "tenant.settings.manage",
  "tenant.teams.manage",
  "tenant.telephony.manage",
  "ops.live.view",
  "ops.recordings.review",
  "ops.qa.score",
  "ops.calls.view",
  "agent.desktop",
  "agent.autodial",
  "agent.callbacks.own",
  "agent.dial",
  "reports.tenant",
];

const ROLE_PERMISSIONS: Record<RoleCode, readonly Permission[]> = {
  PLATFORM_SUPER_ADMIN: ALL_PLATFORM,
  TENANT_ADMIN: [
    "tenant.users.manage",
    "tenant.campaigns.manage",
    "tenant.leads.manage",
    "tenant.numbers.assign",
    "tenant.billing.view",
    "tenant.settings.manage",
    "tenant.teams.manage",
    "tenant.telephony.manage",
    "ops.live.view",
    "ops.recordings.review",
    "ops.qa.score",
    "ops.calls.view",
    "agent.desktop",
    "agent.autodial",
    "agent.callbacks.own",
    "agent.dial",
    "reports.tenant",
  ],
  SUPERVISOR: [
    "ops.live.view",
    "ops.recordings.review",
    "ops.qa.score",
    "ops.calls.view",
    "tenant.leads.manage",
    "tenant.teams.manage",
    "reports.tenant",
    "agent.desktop",
    "agent.autodial",
    "agent.callbacks.own",
    "agent.dial",
  ],
  AGENT: [
    "agent.desktop",
    "agent.autodial",
    "agent.callbacks.own",
    "agent.dial",
    "ops.calls.view",
  ],
  VIEWER: [
    "ops.calls.view",
    "ops.live.view",
    "ops.recordings.review",
    "reports.tenant",
    "tenant.billing.view",
  ],
};

export function permissionsFor(role: RoleCode): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

export function can(role: RoleCode, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isPlatformRole(role: RoleCode): boolean {
  return role === "PLATFORM_SUPER_ADMIN";
}

export type NavItemId =
  | "dashboard"
  | "autodialer"
  | "agent"
  | "leads"
  | "campaigns"
  | "live"
  | "callbacks"
  | "recordings"
  | "sales"
  | "reports"
  | "compliance"
  | "numbers"
  | "billing"
  | "integrations"
  | "platform"
  | "users"
  | "scripts"
  | "support"
  | "status"
  | "calls"
  | "teams"
  | "settings";

/** Which sidebar items each role sees. */
export function navForRole(role: RoleCode): NavItemId[] {
  switch (role) {
    case "PLATFORM_SUPER_ADMIN":
      return [
        "platform",
        "dashboard",
        "agent",
        "autodialer",
        "live",
        "calls",
        "callbacks",
        "leads",
        "campaigns",
        "scripts",
        "recordings",
        "reports",
        "numbers",
        "billing",
        "integrations",
        "compliance",
        "settings",
        "status",
      ];
    case "TENANT_ADMIN":
      return [
        "dashboard",
        "support",
        "users",
        "teams",
        "scripts",
        "campaigns",
        "leads",
        "calls",
        "agent",
        "autodialer",
        "live",
        "callbacks",
        "recordings",
        "sales",
        "reports",
        "numbers",
        "integrations",
        "billing",
        "compliance",
        "settings",
        "status",
      ];
    case "SUPERVISOR":
      return [
        "dashboard",
        "support",
        "scripts",
        "live",
        "calls",
        "recordings",
        "leads",
        "campaigns",
        "callbacks",
        "autodialer",
        "reports",
        "agent",
        "teams",
        "settings",
        "status",
      ];
    case "AGENT":
      return [
        "dashboard",
        "agent",
        "autodialer",
        "callbacks",
        "leads",
        "calls",
        "support",
        "settings",
        "status",
      ];
    case "VIEWER":
      return [
        "dashboard",
        "live",
        "calls",
        "recordings",
        "reports",
        "billing",
        "status",
      ];
  }
}

export const ROLE_LABELS: Record<RoleCode, string> = {
  PLATFORM_SUPER_ADMIN: "Platform Super Admin",
  TENANT_ADMIN: "Call-center Admin",
  SUPERVISOR: "Supervisor",
  AGENT: "Agent",
  VIEWER: "Viewer / Reports",
};

/** Human-readable access summary (for docs / module info). */
export const ROLE_ACCESS_SUMMARY: Record<
  RoleCode,
  { vicidialApprox: string; may: string[]; mayNot: string[] }
> = {
  PLATFORM_SUPER_ADMIN: {
    vicidialApprox: "Level 9 — Master Administrator",
    may: [
      "Manage all tenants and plans",
      "Global numbers and integrations",
      "Cross-tenant reports",
      "Impersonate tenant ops for support",
      "Agent desktop / autodialer for support testing",
    ],
    mayNot: ["Replace a tenant’s day-to-day agent workforce"],
  },
  TENANT_ADMIN: {
    vicidialApprox: "Level 8 — Manager / Admin",
    may: [
      "Users, campaigns, scripts, leads, DIDs",
      "Billing view, compliance settings",
      "Live wall, recordings, QA, reports",
      "Agent desktop / autodialer (test or fill-in)",
    ],
    mayNot: ["Create other platform tenants", "Change platform integrations"],
  },
  SUPERVISOR: {
    vicidialApprox: "Level 7 — Supervisor / QC",
    may: [
      "Live agent wall (monitor)",
      "Recordings review and QA scores",
      "Tenant reports",
      "Leads and callbacks",
      "Coach on agent desktop / autodialer",
      "View campaigns and scripts",
    ],
    mayNot: [
      "Manage users or seats",
      "Billing / numbers / compliance settings",
      "Platform console",
    ],
  },
  AGENT: {
    vicidialApprox: "Level 1 — Standard Agent",
    may: [
      "Agent desktop (queue + manual dial)",
      "Autodialer queue",
      "Own callbacks",
      "Assigned / working leads",
      "In-app support",
    ],
    mayNot: [
      "Live wall, recordings, reports",
      "Users, campaigns admin, billing, DIDs",
      "Compliance or integrations",
    ],
  },
  VIEWER: {
    vicidialApprox: "Reports-only",
    may: [
      "View live wall and calls",
      "Review recordings",
      "Tenant reports and billing view",
    ],
    mayNot: [
      "Create or edit users, campaigns, leads",
      "Dial or change agent presence",
      "Wallet mutations",
    ],
  },
};

export const DEMO_TENANTS = [
  {
    id: "org_demo",
    name: "Demo Call Center Paris",
    slug: "demo-paris",
    plan: "growth",
    agents: 3,
    status: "active",
  },
  {
    id: "org_north",
    name: "Northline Outbound",
    slug: "northline",
    plan: "starter",
    agents: 2,
    status: "trialing",
  },
  {
    id: "org_adriatic",
    name: "Adriatic Sales Hub",
    slug: "adriatic",
    plan: "scale",
    agents: 12,
    status: "active",
  },
] as const;
