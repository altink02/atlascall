import "server-only";
import { cookies } from "next/headers";
import type { RoleCode } from "@atlascall/rbac";
import { DEFAULT_DEMO_ROLE, ROLE_COOKIE } from "./role-config";

const ROLES: RoleCode[] = [
  "PLATFORM_SUPER_ADMIN",
  "TENANT_ADMIN",
  "SUPERVISOR",
  "AGENT",
];

export async function getDemoRole(): Promise<RoleCode> {
  const jar = await cookies();
  const raw = jar.get(ROLE_COOKIE)?.value;
  if (raw && (ROLES as string[]).includes(raw)) return raw as RoleCode;
  return DEFAULT_DEMO_ROLE;
}
