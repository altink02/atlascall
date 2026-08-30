import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { RoleCode } from "@atlascall/rbac";
import { getDemoRole } from "@/auth/get-role";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  type AuthMode,
} from "@/auth/session-config";

const API_BASE = process.env.API_URL ?? "http://localhost:4000";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: RoleCode;
  organizationId: string | null;
  active: boolean;
};

export type AuthContext = {
  mode: AuthMode;
  role: RoleCode;
  user: AuthUser | null;
};

async function fetchMe(token: string): Promise<AuthUser | null> {
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: AuthUser };
    return json.data ?? null;
  } catch {
    return null;
  }
}

export async function getAuthContext(options?: {
  requireReal?: boolean;
}): Promise<AuthContext> {
  const jar = await cookies();
  const mode =
    jar.get(AUTH_MODE_COOKIE)?.value === "real" ? "real" : "demo";

  if (mode === "real") {
    const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;
    if (!token) {
      if (options?.requireReal) redirect("/login");
      return { mode: "demo", role: await getDemoRole(), user: null };
    }
    const user = await fetchMe(token);
    if (!user) {
      redirect("/login?expired=1");
    }
    return { mode: "real", role: user.role, user };
  }

  return { mode: "demo", role: await getDemoRole(), user: null };
}
