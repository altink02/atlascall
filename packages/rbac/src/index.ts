/** Role / permission matrix for platform + tenant scopes. */

export type RoleCode =
  | "PLATFORM_SUPER_ADMIN"
  | "TENANT_ADMIN"
  | "SUPERVISOR"
  | "AGENT";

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
  | "ops.live.view"
  | "ops.recordings.review"
  | "ops.qa.score"
  | "agent.desktop"
  | "agent.autodial"
  | "agent.callbacks.own"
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
  "ops.live.view",
  "ops.recordings.review",
  "ops.qa.score",
  "agent.desktop",
  "agent.autodial",
  "agent.callbacks.own",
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
    "ops.live.view",
    "ops.recordings.review",
    "ops.qa.score",
    "agent.desktop",
    "agent.autodial",
    "agent.callbacks.own",
    "reports.tenant",
  ],
  SUPERVISOR: [
    "ops.live.view",
    "ops.recordings.review",
    "ops.qa.score",
    "tenant.leads.manage",
    "reports.tenant",
    "agent.desktop",
  ],
  AGENT: ["agent.desktop", "agent.autodial", "agent.callbacks.own"],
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
  | "status";

/** Which sidebar items each role sees. */
export function navForRole(role: RoleCode): NavItemId[] {
  switch (role) {
    case "PLATFORM_SUPER_ADMIN":
      return [
        "platform",
        "dashboard",
        "live",
        "recordings",
        "reports",
        "numbers",
        "billing",
        "integrations",
        "compliance",
        "status",
      ];
    case "TENANT_ADMIN":
      return [
        "dashboard",
        "support",
        "users",
        "scripts",
        "campaigns",
        "leads",
        "autodialer",
        "live",
        "recordings",
        "sales",
        "reports",
        "numbers",
        "billing",
        "compliance",
        "status",
      ];
    case "SUPERVISOR":
      return [
        "dashboard",
        "support",
        "scripts",
        "live",
        "recordings",
        "leads",
        "campaigns",
        "callbacks",
        "reports",
        "agent",
        "status",
      ];
    case "AGENT":
      return ["dashboard", "agent", "autodialer", "callbacks", "leads", "support", "status"];
  }
}

export const ROLE_LABELS: Record<RoleCode, string> = {
  PLATFORM_SUPER_ADMIN: "Platform Super Admin",
  TENANT_ADMIN: "Call-center Admin",
  SUPERVISOR: "Supervisor",
  AGENT: "Agent",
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
