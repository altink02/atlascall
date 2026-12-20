import { describe, expect, it } from "vitest";
import { shouldAttachHealthToken } from "./proxy-health-token";

describe("shouldAttachHealthToken", () => {
  it("attaches the token only for an authenticated platform operator", () => {
    expect(
      shouldAttachHealthToken({
        path: "health/detail",
        authKind: "live",
        role: "PLATFORM_SUPER_ADMIN",
      }),
    ).toBe(true);
    expect(
      shouldAttachHealthToken({ path: "health/ready", authKind: "live", role: "PLATFORM_SUPER_ADMIN" }),
    ).toBe(true);
    expect(
      shouldAttachHealthToken({ path: "health", authKind: "live", role: "PLATFORM_SUPER_ADMIN" }),
    ).toBe(true);
  });

  it("never forwards the token for demo sessions (role cookie is user-controlled)", () => {
    expect(
      shouldAttachHealthToken({
        path: "health/detail",
        authKind: "demo",
        role: "PLATFORM_SUPER_ADMIN",
      }),
    ).toBe(false);
  });

  it("never forwards the token to unauthenticated or unavailable sessions", () => {
    for (const authKind of ["unauthorized", "unavailable"] as const) {
      expect(
        shouldAttachHealthToken({ path: "health/detail", authKind, role: "PLATFORM_SUPER_ADMIN" }),
      ).toBe(false);
    }
  });

  it("never forwards the token to non-platform roles", () => {
    for (const role of ["TENANT_ADMIN", "SUPERVISOR", "AGENT"]) {
      expect(shouldAttachHealthToken({ path: "health/detail", authKind: "live", role })).toBe(false);
    }
  });

  it("does not attach the token to non-health paths", () => {
    expect(
      shouldAttachHealthToken({ path: "calls", authKind: "live", role: "PLATFORM_SUPER_ADMIN" }),
    ).toBe(false);
    expect(
      shouldAttachHealthToken({ path: "healthcheck", authKind: "live", role: "PLATFORM_SUPER_ADMIN" }),
    ).toBe(false);
  });
});
