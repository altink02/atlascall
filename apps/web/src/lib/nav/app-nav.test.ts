import { describe, expect, it } from "vitest";
import { navForRole } from "@atlascall/rbac";
import {
  AGENT_BOTTOM_NAV,
  AGENT_CRITICAL_NAV,
  NAV_HREF,
  visibleAgentBottomNav,
  visibleNavForRole,
} from "./app-nav.js";

const dictStub = {
  nav: {
    dashboard: "Dashboard",
    autodialer: "Autodialer",
    agentDesktop: "Agent",
    leads: "Leads",
    campaigns: "Campaigns",
    live: "Live",
    callbacks: "Callbacks",
    recordings: "Recordings",
    sales: "Sales",
    reports: "Reports",
    compliance: "Compliance",
    numbers: "Numbers",
    billing: "Billing",
    integrations: "Integrations",
    platform: "Platform",
    support: "Support",
    users: "Users",
    scripts: "Scripts",
    status: "Status",
    groupOperations: "Ops",
    groupCalling: "Calling",
    groupData: "Data",
    groupManagement: "Mgmt",
    groupAccount: "Account",
    groupPlatform: "Platform",
    groupSettings: "Settings",
    groupTelephony: "Telephony",
    groupPeople: "People",
    groupInsights: "Insights",
  },
} as never;

describe("app nav contracts", () => {
  it("keeps AGENT bottom nav as the four agent-critical destinations", () => {
    expect(AGENT_BOTTOM_NAV).toEqual(["agent", "autodialer", "callbacks", "leads"]);
    expect(AGENT_CRITICAL_NAV).toEqual(AGENT_BOTTOM_NAV);
    for (const id of AGENT_BOTTOM_NAV) {
      expect(navForRole("AGENT")).toContain(id);
      expect(NAV_HREF[id]).toMatch(/^\/app\//);
    }
  });

  it("does not regress RBAC: AGENT never sees admin-only destinations", () => {
    const agent = navForRole("AGENT");
    expect(agent).not.toContain("billing");
    expect(agent).not.toContain("users");
    expect(agent).not.toContain("integrations");
    expect(agent).not.toContain("platform");
    expect(agent).not.toContain("campaigns");
    expect(agent).not.toContain("live");
    expect(visibleNavForRole("AGENT", dictStub).flatMap((g) => g.items.map((i) => i.id))).toEqual(
      expect.arrayContaining(["agent", "autodialer", "callbacks", "leads", "support", "status"]),
    );
    expect(visibleNavForRole("AGENT", dictStub).flatMap((g) => g.items.map((i) => i.id))).not.toContain(
      "billing",
    );
  });

  it("renders AGENT bottom-nav items from RBAC, not a hardcoded extra list", () => {
    const items = visibleAgentBottomNav("AGENT", dictStub);
    expect(items.map((i) => i.id)).toEqual(["agent", "autodialer", "callbacks", "leads"]);
    expect(visibleAgentBottomNav("TENANT_ADMIN", dictStub)).toEqual([]);
    expect(visibleAgentBottomNav("SUPERVISOR", dictStub)).toEqual([]);
  });

  it("keeps TENANT_ADMIN and SUPERVISOR nav distinct", () => {
    expect(navForRole("TENANT_ADMIN")).toContain("users");
    expect(navForRole("TENANT_ADMIN")).toContain("billing");
    expect(navForRole("TENANT_ADMIN")).toContain("agent");
    expect(navForRole("SUPERVISOR")).toContain("live");
    expect(navForRole("SUPERVISOR")).toContain("agent");
    expect(navForRole("SUPERVISOR")).toContain("autodialer");
    expect(navForRole("SUPERVISOR")).not.toContain("billing");
    expect(navForRole("PLATFORM_SUPER_ADMIN")).toContain("platform");
    expect(navForRole("PLATFORM_SUPER_ADMIN")).toContain("agent");
    expect(navForRole("PLATFORM_SUPER_ADMIN")).toContain("autodialer");
    expect(navForRole("PLATFORM_SUPER_ADMIN")).toContain("leads");
    expect(navForRole("PLATFORM_SUPER_ADMIN")).toContain("campaigns");
  });
});