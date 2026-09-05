import { describe, expect, it } from "vitest";
import { decodeAccessTokenClaims } from "./access-token-claims";

function makeToken(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

describe("decodeAccessTokenClaims", () => {
  it("returns user claims from a well-formed token", () => {
    const token = makeToken({
      sub: "user-1",
      email: "admin@atlascall.io",
      name: "Admin",
      role: "PLATFORM_SUPER_ADMIN",
      orgId: null,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const user = decodeAccessTokenClaims(token);
    expect(user).toEqual({
      id: "user-1",
      email: "admin@atlascall.io",
      name: "Admin",
      role: "PLATFORM_SUPER_ADMIN",
      organizationId: null,
      active: true,
    });
  });

  it("rejects expired tokens", () => {
    const token = makeToken({
      sub: "user-1",
      email: "admin@atlascall.io",
      role: "AGENT",
      exp: Math.floor(Date.now() / 1000) - 10,
    });
    expect(decodeAccessTokenClaims(token)).toBeNull();
  });

  it("rejects unknown roles", () => {
    const token = makeToken({
      sub: "user-1",
      email: "admin@atlascall.io",
      role: "HACKER",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    expect(decodeAccessTokenClaims(token)).toBeNull();
  });
});
