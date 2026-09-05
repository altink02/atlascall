import { describe, expect, it } from "vitest";
import { can, navForRole, permissionsFor, ROLE_ACCESS_SUMMARY } from "./index.js";

describe("@atlascall/rbac", () => {
  it("gives platform super admin tenant create power", () => {
    expect(can("PLATFORM_SUPER_ADMIN", "platform.tenants.manage")).toBe(true);
    expect(can("TENANT_ADMIN", "platform.tenants.manage")).toBe(false);
    expect(can("AGENT", "platform.tenants.manage")).toBe(false);
  });

  it("limits agents to desktop/autodial/own callbacks/dial", () => {
    const perms = permissionsFor("AGENT");
    expect(perms).toEqual([
      "agent.desktop",
      "agent.autodial",
      "agent.callbacks.own",
      "agent.dial",
      "ops.calls.view",
    ]);
    expect(navForRole("AGENT")).not.toContain("integrations");
    expect(navForRole("AGENT")).not.toContain("platform");
  });

  it("shows platform console only to super admin", () => {
    expect(navForRole("PLATFORM_SUPER_ADMIN")).toContain("platform");
    expect(navForRole("TENANT_ADMIN")).not.toContain("platform");
  });

  it("does not regress AGENT nav away from desktop/autodialer/callbacks/leads", () => {
    const nav = navForRole("AGENT");
    expect(nav).toEqual(expect.arrayContaining(["agent", "autodialer", "callbacks", "leads", "support", "status"]));
    expect(nav).not.toContain("billing");
    expect(nav).not.toContain("users");
    expect(nav).not.toContain("integrations");
    expect(nav).not.toContain("platform");
    expect(nav).not.toContain("live");
  });

  it("keeps supervisor live-ops access without billing (VICIdial ≈ L7)", () => {
    const nav = navForRole("SUPERVISOR");
    expect(nav).toEqual(expect.arrayContaining(["live", "agent", "autodialer", "callbacks", "leads", "recordings", "reports"]));
    expect(nav).not.toContain("billing");
    expect(nav).not.toContain("integrations");
    expect(nav).not.toContain("users");
    expect(can("SUPERVISOR", "ops.live.view")).toBe(true);
    expect(can("SUPERVISOR", "ops.qa.score")).toBe(true);
    expect(can("SUPERVISOR", "agent.autodial")).toBe(true);
    expect(can("SUPERVISOR", "tenant.users.manage")).toBe(false);
    expect(can("SUPERVISOR", "tenant.billing.view")).toBe(false);
  });

  it("lets tenant admin use agent tools for fill-in (VICIdial ≈ L8)", () => {
    expect(navForRole("TENANT_ADMIN")).toEqual(
      expect.arrayContaining(["users", "billing", "agent", "autodialer", "live"]),
    );
    expect(can("TENANT_ADMIN", "tenant.users.manage")).toBe(true);
    expect(can("TENANT_ADMIN", "agent.desktop")).toBe(true);
  });

  it("exports a VICIdial-aligned access summary for every role", () => {
    for (const role of ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN", "SUPERVISOR", "AGENT"] as const) {
      expect(ROLE_ACCESS_SUMMARY[role].vicidialApprox.length).toBeGreaterThan(3);
      expect(ROLE_ACCESS_SUMMARY[role].may.length).toBeGreaterThan(0);
      expect(ROLE_ACCESS_SUMMARY[role].mayNot.length).toBeGreaterThan(0);
    }
  });
});
