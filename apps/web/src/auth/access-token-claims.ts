import type { RoleCode } from "@atlascall/rbac";

export type AccessTokenClaims = {
  id: string;
  email: string;
  name: string;
  role: RoleCode;
  organizationId: string | null;
  active: boolean;
};

const ROLE_CODES = new Set<string>([
  "PLATFORM_SUPER_ADMIN",
  "TENANT_ADMIN",
  "SUPERVISOR",
  "AGENT",
]);

/** Decode JWT payload without verifying — soft fallback when API is briefly unreachable. */
export function decodeAccessTokenClaims(token: string): AccessTokenClaims | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2 || !parts[1]) return null;
    const json = Buffer.from(parts[1], "base64url").toString("utf8");
    const payload = JSON.parse(json) as {
      sub?: string;
      email?: string;
      name?: string;
      role?: string;
      orgId?: string | null;
      exp?: number;
    };
    if (payload.exp && payload.exp * 1000 <= Date.now()) return null;
    if (!payload.sub || !payload.email || !payload.role) return null;
    if (!ROLE_CODES.has(payload.role)) return null;
    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name ?? payload.email,
      role: payload.role as RoleCode,
      organizationId: payload.orgId ?? null,
      active: true,
    };
  } catch {
    return null;
  }
}
