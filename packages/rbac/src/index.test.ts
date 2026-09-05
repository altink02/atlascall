import { describe, expect, it } from "vitest";
import { can, navForRole, permissionsFor } from "./index.js";

describe("@atlascall/rbac", () => {
  it("gives platform super admin tenant create power", () => {
    expect(can("PLATFORM_SUPER_ADMIN", "platform.tenants.manage")).toBe(true);
    expect(can("TENANT_ADMIN", "platform.tenants.manage")).toBe(false);
    expect(can("AGENT", "platform.tenants.manage")).toBe(false);
  });

  it("limits agents to desktop/autodial/own callbacks", () => {
    const perms = permissionsFor("AGENT");
    expect(perms).toEqual([
      "agent.desktop",
      "agent.autodial",
      "agent.callbacks.own",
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

  it("keeps supervisor live-ops access without billing", () => {
    const nav = navForRole("SUPERVISOR");
    expect(nav).toEqual(expect.arrayContaining(["live", "agent", "callbacks", "leads"]));
    expect(nav).not.toContain("billing");
    expect(nav).not.toContain("integrations");
  });
});
