import "server-only";
import { cookies } from "next/headers";
import type { RoleCode } from "@atlascall/rbac";
import { DEFAULT_DEMO_ROLE, DEMO_ROLES, ROLE_COOKIE } from "./role-config";

export async function getDemoRole(): Promise<RoleCode> {
  const jar = await cookies();
  const raw = jar.get(ROLE_COOKIE)?.value;
  if (raw && (DEMO_ROLES as readonly string[]).includes(raw)) return raw as RoleCode;
  return DEFAULT_DEMO_ROLE;
}
