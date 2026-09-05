import "server-only";
import { cookies, headers } from "next/headers";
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
  basePath: "/app" | "/demo/app";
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
  const hdrs = await headers();
  const demoScope = hdrs.get("x-demo-scope") === "1" || hdrs.get("x-app-base") === "/demo/app";
  const headerBase = hdrs.get("x-app-base");
  const basePath: "/app" | "/demo/app" =
    headerBase === "/demo/app" || demoScope ? "/demo/app" : "/app";

  // Demo scope is always demo mode — never production data.
  if (demoScope || basePath === "/demo/app") {
    return {
      mode: "demo",
      role: await getDemoRole(),
      user: null,
      basePath: "/demo/app",
    };
  }

  const modeCookie = jar.get(AUTH_MODE_COOKIE)?.value;
  const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;

  if (token && modeCookie === "real") {
    const user = await fetchMe(token);
    if (!user) {
      redirect("/login?expired=1");
    }
    return { mode: "real", role: user.role, user, basePath: "/app" };
  }

  if (options?.requireReal) {
    redirect("/login");
  }

  // Production /app without a real session — send to login (middleware should catch first).
  redirect("/login");
}
