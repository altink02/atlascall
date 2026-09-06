import { describe, expect, it } from "vitest";
import {
  can,
  isPlatformRole,
  navForRole,
  permissionsFor,
  ROLE_ACCESS_SUMMARY,
  type Permission,
  type RoleCode,
} from "./index.js";

const ALL_ROLES: RoleCode[] = [
  "PLATFORM_SUPER_ADMIN",
  "TENANT_ADMIN",
  "SUPERVISOR",
  "AGENT",
  "VIEWER",
];

/** Explicit deny expectations — fail closed for privilege escalation. */
const MUST_DENY: Record<RoleCode, Permission[]> = {
  PLATFORM_SUPER_ADMIN: [],
  TENANT_ADMIN: [
    "platform.tenants.manage",
    "platform.billing.manage",
    "platform.integrations.manage",
    "platform.numbers.global",
    "platform.reports.cross_tenant",
  ],
  SUPERVISOR: [
    "platform.tenants.manage",
    "platform.billing.manage",
    "platform.integrations.manage",
    "tenant.users.manage",
    "tenant.campaigns.manage",
    "tenant.billing.view",
    "tenant.settings.manage",
    "tenant.numbers.assign",
    "tenant.telephony.manage",
  ],
  AGENT: [
    "platform.tenants.manage",
    "platform.integrations.manage",
    "tenant.users.manage",
    "tenant.campaigns.manage",
    "tenant.billing.view",
    "tenant.settings.manage",
    "tenant.telephony.manage",
    "tenant.numbers.assign",
    "ops.live.view",
    "ops.recordings.review",
    "ops.qa.score",
    "reports.tenant",
  ],
  VIEWER: [
    "platform.tenants.manage",
    "tenant.users.manage",
    "tenant.campaigns.manage",
    "tenant.leads.manage",
    "tenant.settings.manage",
    "tenant.telephony.manage",
    "agent.desktop",
    "agent.autodial",
    "agent.dial",
    "agent.callbacks.own",
    "ops.qa.score",
  ],
};

/** Critical product capabilities each role must retain. */
const MUST_ALLOW: Record<RoleCode, Permission[]> = {
  PLATFORM_SUPER_ADMIN: [
    "platform.tenants.manage",
    "tenant.campaigns.manage",
    "agent.dial",
    "ops.live.view",
  ],
  TENANT_ADMIN: [
    "tenant.users.manage",
    "tenant.campaigns.manage",
    "tenant.telephony.manage",
    "agent.desktop",
    "ops.live.view",
  ],
  SUPERVISOR: ["ops.live.view", "ops.qa.score", "agent.desktop", "reports.tenant"],
  AGENT: ["agent.desktop", "agent.autodial", "agent.dial", "agent.callbacks.own", "ops.calls.view"],
  VIEWER: ["ops.live.view", "ops.calls.view", "ops.recordings.review", "reports.tenant", "tenant.billing.view"],
};

describe("RBAC full role × permission matrix", () => {
  it("covers every role in ROLE_ACCESS_SUMMARY", () => {
    for (const role of ALL_ROLES) {
      expect(ROLE_ACCESS_SUMMARY[role]).toBeDefined();
      expect(permissionsFor(role).length).toBeGreaterThan(0);
      expect(navForRole(role).length).toBeGreaterThan(0);
    }
  });

  it("denies privilege-escalation permissions", () => {
    for (const role of ALL_ROLES) {
      for (const perm of MUST_DENY[role]) {
        expect(can(role, perm), `${role} must NOT have ${perm}`).toBe(false);
      }
    }
  });

  it("allows required product capabilities", () => {
    for (const role of ALL_ROLES) {
      for (const perm of MUST_ALLOW[role]) {
        expect(can(role, perm), `${role} must have ${perm}`).toBe(true);
      }
    }
  });

  it("marks only PLATFORM_SUPER_ADMIN as platform role", () => {
    expect(isPlatformRole("PLATFORM_SUPER_ADMIN")).toBe(true);
    for (const role of ALL_ROLES.filter((r) => r !== "PLATFORM_SUPER_ADMIN")) {
      expect(isPlatformRole(role)).toBe(false);
    }
  });

  it("emergency-stop capability stays tenant-admin+ (campaigns.manage)", () => {
    expect(can("TENANT_ADMIN", "tenant.campaigns.manage")).toBe(true);
    expect(can("PLATFORM_SUPER_ADMIN", "tenant.campaigns.manage")).toBe(true);
    expect(can("SUPERVISOR", "tenant.campaigns.manage")).toBe(false);
    expect(can("AGENT", "tenant.campaigns.manage")).toBe(false);
    expect(can("VIEWER", "tenant.campaigns.manage")).toBe(false);
  });

  it("dial capability is agent-capable roles only (not VIEWER)", () => {
    expect(can("AGENT", "agent.dial")).toBe(true);
    expect(can("SUPERVISOR", "agent.dial")).toBe(true);
    expect(can("TENANT_ADMIN", "agent.dial")).toBe(true);
    expect(can("VIEWER", "agent.dial")).toBe(false);
  });

  it("viewer cannot mutate users or campaigns via nav", () => {
    const nav = navForRole("VIEWER");
    expect(nav).not.toContain("users");
    expect(nav).not.toContain("campaigns");
    expect(nav).not.toContain("agent");
    expect(nav).not.toContain("autodialer");
    expect(nav).not.toContain("integrations");
  });

  it("permissionsFor is stable and subset of ALL for non-platform roles", () => {
    const platform = new Set(permissionsFor("PLATFORM_SUPER_ADMIN"));
    for (const role of ALL_ROLES) {
      for (const p of permissionsFor(role)) {
        expect(platform.has(p), `${role}.${p} unknown to platform set`).toBe(true);
      }
    }
  });
});

/**
 * API surface expectations (PermissionsGuard uses OR of listed permissions).
 * These encode product policy for critical endpoints — keep in sync with controllers.
 */
describe("Critical API permission policy", () => {
  type RoutePolicy = {
    id: string;
    anyOf: Permission[];
    allow: RoleCode[];
    deny: RoleCode[];
  };

  const routes: RoutePolicy[] = [
    {
      id: "POST /campaigns/emergency-stop",
      anyOf: ["tenant.campaigns.manage"],
      allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN"],
      deny: ["SUPERVISOR", "AGENT", "VIEWER"],
    },
    {
      id: "POST /telephony/test-call",
      anyOf: ["tenant.telephony.manage", "platform.integrations.manage", "agent.dial"],
      allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN", "SUPERVISOR", "AGENT"],
      deny: ["VIEWER"],
    },
    {
      id: "GET /platform/settings",
      anyOf: ["platform.tenants.manage"],
      allow: ["PLATFORM_SUPER_ADMIN"],
      deny: ["TENANT_ADMIN", "SUPERVISOR", "AGENT", "VIEWER"],
    },
    {
      id: "POST /dialer/dial",
      anyOf: ["agent.autodial", "agent.desktop"],
      allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN", "SUPERVISOR", "AGENT"],
      deny: ["VIEWER"],
    },
    {
      id: "GET live wall",
      anyOf: ["ops.live.view"],
      allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN", "SUPERVISOR", "VIEWER"],
      deny: ["AGENT"],
    },
  ];

  function roleCanHit(role: RoleCode, anyOf: Permission[]): boolean {
    return anyOf.some((p) => can(role, p));
  }

  for (const route of routes) {
    it(`${route.id}: allow/deny matches policy`, () => {
      for (const role of route.allow) {
        expect(roleCanHit(role, route.anyOf), `${role} should access ${route.id}`).toBe(true);
      }
      for (const role of route.deny) {
        expect(roleCanHit(role, route.anyOf), `${role} must be denied ${route.id}`).toBe(false);
      }
    });
  }
});
