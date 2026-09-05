import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { RoleCode } from "@atlascall/rbac";
import { getDemoRole } from "@/auth/get-role";
import { decodeAccessTokenClaims } from "@/auth/access-token-claims";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  type AuthMode,
} from "@/auth/session-config";

const API_BASE = process.env.API_URL ?? "http://localhost:4000";
const ME_TIMEOUT_MS = 12_000;
const ME_RETRIES = 2;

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

type MeResult =
  | { kind: "ok"; user: AuthUser }
  | { kind: "unauthorized" }
  | { kind: "transient" };

async function fetchMeOnce(token: string): Promise<MeResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ME_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: controller.signal,
    });
    if (res.status === 401 || res.status === 403) return { kind: "unauthorized" };
    if (!res.ok) return { kind: "transient" };
    const json = (await res.json()) as { data?: AuthUser };
    if (!json.data?.id || !json.data.role) return { kind: "transient" };
    return { kind: "ok", user: json.data };
  } catch {
    return { kind: "transient" };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchMe(token: string): Promise<MeResult> {
  let last: MeResult = { kind: "transient" };
  for (let attempt = 0; attempt < ME_RETRIES; attempt++) {
    last = await fetchMeOnce(token);
    if (last.kind !== "transient") return last;
    if (attempt + 1 < ME_RETRIES) {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return last;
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
    const me = await fetchMe(token);
    if (me.kind === "ok") {
      return { mode: "real", role: me.user.role, user: me.user, basePath: "/app" };
    }
    if (me.kind === "unauthorized") {
      // Real invalid/expired token — force re-login.
      redirect("/login?expired=1");
    }
    // Transient API failure (Render cold start, network blip): keep session via JWT claims
    // instead of falsely logging the user out with "session expired".
    const soft = decodeAccessTokenClaims(token);
    if (soft) {
      return { mode: "real", role: soft.role, user: soft, basePath: "/app" };
    }
    redirect("/login?expired=1");
  }

  if (options?.requireReal) {
    redirect("/login");
  }

  // Production /app without a real session — send to login (middleware should catch first).
  redirect("/login");
}
