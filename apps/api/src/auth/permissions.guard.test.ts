import { describe, expect, it } from "vitest";
import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PermissionsGuard } from "./permissions.guard.js";
import { PERMISSIONS_KEY } from "./rbac.decorator.js";

function mockContext(user: unknown, handlerPerms: string[]) {
  const reflector = {
    getAllAndOverride: (key: string) => (key === PERMISSIONS_KEY ? handlerPerms : undefined),
  } as unknown as Reflector;
  const guard = new PermissionsGuard(reflector);
  const ctx = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  };
  return { guard, ctx };
}

describe("PermissionsGuard", () => {
  it("allows when no permissions are required", () => {
    const { guard, ctx } = mockContext({ role: "AGENT" }, []);
    expect(guard.canActivate(ctx as never)).toBe(true);
  });

  it("rejects missing user", () => {
    const { guard, ctx } = mockContext(null, ["agent.dial"]);
    expect(() => guard.canActivate(ctx as never)).toThrow(UnauthorizedException);
  });

  it("rejects agent for platform permission", () => {
    const { guard, ctx } = mockContext({ role: "AGENT" }, ["platform.tenants.manage"]);
    expect(() => guard.canActivate(ctx as never)).toThrow(ForbiddenException);
  });

  it("allows tenant admin for campaigns.manage", () => {
    const { guard, ctx } = mockContext({ role: "TENANT_ADMIN" }, ["tenant.campaigns.manage"]);
    expect(guard.canActivate(ctx as never)).toBe(true);
  });

  it("allows OR of permissions (agent.dial OR telephony.manage)", () => {
    const { guard, ctx } = mockContext(
      { role: "AGENT" },
      ["tenant.telephony.manage", "agent.dial"],
    );
    expect(guard.canActivate(ctx as never)).toBe(true);
  });

  it("blocks read-only API keys from write permissions", () => {
    const { guard, ctx } = mockContext(
      { role: "TENANT_ADMIN", authType: "api_key", apiKeyScopes: ["read"] },
      ["tenant.campaigns.manage"],
    );
    expect(() => guard.canActivate(ctx as never)).toThrow(ForbiddenException);
  });

  it("allows write-scoped API keys for manage permissions", () => {
    const { guard, ctx } = mockContext(
      { role: "TENANT_ADMIN", authType: "api_key", apiKeyScopes: ["write"] },
      ["tenant.campaigns.manage"],
    );
    expect(guard.canActivate(ctx as never)).toBe(true);
  });
});
