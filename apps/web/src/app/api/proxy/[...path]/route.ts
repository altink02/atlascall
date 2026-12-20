import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ROLE_COOKIE } from "@/auth/role-config";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
  REFRESH_TOKEN_COOKIE,
} from "@/auth/session-config";
import { decodeAccessTokenClaims } from "@/auth/access-token-claims";
import { refreshAccessToken } from "@/auth/refresh-access-token";
import { can, type RoleCode } from "@atlascall/rbac";
import { getApiBaseUrl } from "@/lib/api-base";
import { fetchTelephonyUpstream, wakeTelephonyApi } from "@/lib/telephony/cold-start";
import { shouldAttachHealthToken } from "@/lib/proxy-health-token";

/** SIP outbound via proxy can take a while; keep the function alive. */
export const maxDuration = 60;

const UPSTREAM_TIMEOUT_MS = 55_000;
const ACCESS_MAX_AGE = 60 * 60 * 8;
const MODE_MAX_AGE = 60 * 60 * 24 * 365;

/** Reject path traversal before allowlist checks. */
function normalizeProxyPath(segments: string[]): string | null {
  const parts: string[] = [];
  for (const raw of segments) {
    const seg = decodeURIComponent(raw).trim();
    if (!seg || seg === ".") continue;
    if (seg === ".." || seg.includes("/") || seg.includes("\\")) return null;
    parts.push(seg);
  }
  return parts.length ? parts.join("/") : null;
}

function allowedForRole(path: string, role: RoleCode, method: string): boolean {
  if (path.startsWith("users")) {
    if (method === "GET") {
      return (
        can(role, "tenant.users.manage") ||
        can(role, "tenant.teams.manage") ||
        role === "PLATFORM_SUPER_ADMIN"
      );
    }
    return can(role, "tenant.users.manage") || role === "PLATFORM_SUPER_ADMIN";
  }
  if (path.startsWith("admin/integrations")) {
    if (method === "GET" || /\/test$/.test(path) || /\/assign$/.test(path)) {
      if (/\/assign$/.test(path)) {
        return can(role, "platform.integrations.manage") || role === "PLATFORM_SUPER_ADMIN";
      }
      // /secrets is platform-only on the API; proxy still allows the GET attempt.
      return (
        can(role, "platform.integrations.manage") ||
        can(role, "tenant.telephony.manage") ||
        role === "PLATFORM_SUPER_ADMIN"
      );
    }
    return (
      can(role, "platform.integrations.manage") ||
      can(role, "tenant.telephony.manage") ||
      role === "PLATFORM_SUPER_ADMIN"
    );
  }
  if (path.startsWith("teams")) {
    if (method === "GET") {
      return can(role, "ops.live.view") || can(role, "tenant.teams.manage");
    }
    return can(role, "tenant.teams.manage");
  }
  if (path.startsWith("calls")) {
    if (method === "GET") {
      return can(role, "ops.calls.view") || can(role, "agent.dial");
    }
    return can(role, "agent.autodial") || can(role, "agent.desktop") || can(role, "agent.dial");
  }
  if (path.startsWith("caller-ids")) {
    if (method === "GET") {
      return (
        can(role, "ops.calls.view") ||
        can(role, "agent.dial") ||
        can(role, "tenant.telephony.manage") ||
        role === "PLATFORM_SUPER_ADMIN"
      );
    }
    return can(role, "tenant.telephony.manage") || role === "PLATFORM_SUPER_ADMIN";
  }
  if (path.startsWith("telephony")) {
    return (
      can(role, "platform.integrations.manage") ||
      can(role, "tenant.telephony.manage") ||
      can(role, "agent.dial") ||
      role === "PLATFORM_SUPER_ADMIN"
    );
  }
  if (path.startsWith("numbers")) {
    return (
      can(role, "platform.numbers.global") ||
      can(role, "tenant.numbers.assign") ||
      can(role, "tenant.settings.manage")
    );
  }
  if (path.startsWith("billing/")) {
    return (
      can(role, "tenant.billing.view") ||
      can(role, "platform.billing.manage")
    );
  }
  if (path.startsWith("feature-flags")) {
    return (
      can(role, "platform.tenants.manage") ||
      can(role, "tenant.settings.manage") ||
      role === "PLATFORM_SUPER_ADMIN"
    );
  }
  if (path.startsWith("wallet")) {
    return (
      can(role, "tenant.billing.view") ||
      can(role, "platform.billing.manage")
    );
  }
  if (path.startsWith("vouchers")) {
    return (
      can(role, "tenant.billing.view") ||
      can(role, "platform.billing.manage")
    );
  }
  if (path.startsWith("invoices")) {
    return (
      can(role, "tenant.billing.view") ||
      can(role, "platform.billing.manage")
    );
  }
  if (path.startsWith("rates")) {
    return (
      can(role, "tenant.billing.view") ||
      can(role, "platform.billing.manage")
    );
  }
  if (path.startsWith("api-keys")) {
    return can(role, "tenant.settings.manage") || role === "PLATFORM_SUPER_ADMIN";
  }
  if (path.startsWith("webhooks")) {
    return can(role, "tenant.settings.manage") || role === "PLATFORM_SUPER_ADMIN";
  }
  if (path.startsWith("support/")) {
    return can(role, "tenant.settings.manage") || role === "PLATFORM_SUPER_ADMIN";
  }
  if (path.startsWith("scripts")) {
    if (method === "GET") return true;
    return (
      role === "TENANT_ADMIN" ||
      role === "SUPERVISOR" ||
      role === "PLATFORM_SUPER_ADMIN"
    );
  }
  if (path.startsWith("leads")) {
    if (method === "GET") {
      return (
        can(role, "tenant.leads.manage") ||
        role === "AGENT" ||
        role === "SUPERVISOR"
      );
    }
    return can(role, "tenant.leads.manage") || role === "SUPERVISOR";
  }
  if (path.startsWith("sales")) {
    if (method === "GET") {
      return (
        can(role, "tenant.leads.manage") ||
        can(role, "agent.desktop") ||
        can(role, "reports.tenant") ||
        role === "PLATFORM_SUPER_ADMIN"
      );
    }
    return (
      can(role, "tenant.leads.manage") ||
      can(role, "agent.desktop") ||
      role === "PLATFORM_SUPER_ADMIN"
    );
  }
  if (path.startsWith("callbacks")) {
    return can(role, "agent.callbacks.own") || can(role, "tenant.leads.manage") || can(role, "ops.live.view");
  }
  if (path.startsWith("notifications")) {
    return true;
  }
  if (path.startsWith("campaigns")) {
    if (method === "GET") {
      return (
        can(role, "tenant.campaigns.manage") ||
        can(role, "tenant.leads.manage") ||
        can(role, "ops.live.view") ||
        can(role, "agent.desktop")
      );
    }
    return can(role, "tenant.campaigns.manage");
  }
  if (path.startsWith("compliance/")) {
    return can(role, "tenant.settings.manage") || can(role, "tenant.campaigns.manage") || can(role, "agent.autodial");
  }
  if (path.startsWith("dialer/")) {
    return can(role, "agent.autodial") || can(role, "agent.desktop") || can(role, "tenant.campaigns.manage");
  }
  if (path.startsWith("live/")) {
    return can(role, "ops.live.view");
  }
  if (path.startsWith("reports/")) {
    return can(role, "reports.tenant") || can(role, "platform.reports.cross_tenant");
  }
  if (path.startsWith("recordings")) {
    return can(role, "ops.recordings.review") || can(role, "reports.tenant");
  }
  if (path.startsWith("organizations")) {
    return can(role, "tenant.settings.manage") || role === "PLATFORM_SUPER_ADMIN";
  }
  if (path.startsWith("platform/")) {
    return role === "PLATFORM_SUPER_ADMIN";
  }
  if (path.startsWith("audit/")) {
    return can(role, "platform.tenants.manage") || can(role, "tenant.settings.manage");
  }
  if (path === "health" || path.startsWith("health/")) {
    return role === "PLATFORM_SUPER_ADMIN";
  }
  return false;
}

async function safeJson(res: Response): Promise<Record<string, unknown> | null> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function withSessionCookies(res: NextResponse, accessToken: string, refreshed: boolean): NextResponse {
  // Always repair mode when we have a live JWT (stale/missing mode caused unauthenticated upstream).
  res.cookies.set(AUTH_MODE_COOKIE, "real", { ...COOKIE_OPTS, maxAge: MODE_MAX_AGE });
  if (refreshed) {
    res.cookies.set(ACCESS_TOKEN_COOKIE, accessToken, { ...COOKIE_OPTS, maxAge: ACCESS_MAX_AGE });
  }
  return res;
}

type LiveAuth =
  | { kind: "live"; token: string; role: RoleCode; refreshed: boolean }
  | { kind: "demo"; role: RoleCode }
  | { kind: "unauthorized" }
  | { kind: "unavailable" };

async function resolveProxyAuth(
  apiBase: string,
  jar: Awaited<ReturnType<typeof cookies>>,
): Promise<LiveAuth> {
  const mode = jar.get(AUTH_MODE_COOKIE)?.value;
  let token = jar.get(ACCESS_TOKEN_COOKIE)?.value?.trim() || "";
  const refresh = jar.get(REFRESH_TOKEN_COOKIE)?.value?.trim() || "";
  let refreshed = false;

  // Match getAuthContext: any access JWT means live — do not require mode=real.
  const wantsLive = Boolean(token) || mode === "real";
  if (!wantsLive) {
    return { kind: "demo", role: (jar.get(ROLE_COOKIE)?.value ?? "AGENT") as RoleCode };
  }

  if (!token && refresh) {
    const next = await refreshAccessToken(refresh);
    if (next) {
      token = next;
      refreshed = true;
    }
  }

  if (!token) {
    return { kind: "unauthorized" };
  }

  const resolveRoleFromMe = async (access: string): Promise<LiveAuth> => {
    try {
      const meRes = await fetch(`${apiBase}/auth/me`, {
        headers: { Authorization: `Bearer ${access}` },
        cache: "no-store",
      });
      if (meRes.status === 401 || meRes.status === 403) {
        if (refresh && !refreshed) {
          const next = await refreshAccessToken(refresh);
          if (next) {
            token = next;
            refreshed = true;
            return resolveRoleFromMe(next);
          }
        }
        return { kind: "unauthorized" };
      }
      if (meRes.ok) {
        const meJson = await safeJson(meRes);
        const fromApi = (meJson?.data as { role?: RoleCode } | undefined)?.role;
        if (fromApi) {
          return { kind: "live", token: access, role: fromApi, refreshed };
        }
        const soft = decodeAccessTokenClaims(access);
        if (!soft) return { kind: "unauthorized" };
        return { kind: "live", token: access, role: soft.role, refreshed };
      }
      const soft = decodeAccessTokenClaims(access);
      if (!soft) return { kind: "unavailable" };
      return { kind: "live", token: access, role: soft.role, refreshed };
    } catch {
      const soft = decodeAccessTokenClaims(access);
      if (!soft) return { kind: "unavailable" };
      return { kind: "live", token: access, role: soft.role, refreshed };
    }
  };

  return resolveRoleFromMe(token);
}

async function proxy(request: NextRequest, path: string) {
  const apiBase = getApiBaseUrl();
  try {
    const jar = await cookies();
    const auth = await resolveProxyAuth(apiBase, jar);

    if (auth.kind === "unauthorized") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "AUTH_REQUIRED",
            message: "Authentication required. Sign out and sign in again.",
          },
        },
        { status: 401 },
      );
    }
    if (auth.kind === "unavailable") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "AUTH_UNAVAILABLE",
            message: "Authentication service temporarily unavailable",
          },
        },
        { status: 503 },
      );
    }

    const role = auth.role;
    if (!allowedForRole(path, role, request.method)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const url = `${apiBase}/${path}${request.nextUrl.search}`;
    const headers = new Headers();
    const contentType = request.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);
    if (auth.kind === "live") {
      headers.set("Authorization", `Bearer ${auth.token}`);
    }
    // Only hand the platform health token to an authenticated platform operator:
    // the demo role cookie is unsigned, so trusting it here would expose
    // /health/detail to anonymous visitors.
    if (shouldAttachHealthToken({ path, authKind: auth.kind, role })) {
      const healthToken = process.env.HEALTH_INTERNAL_SECRET?.trim();
      if (healthToken) headers.set("x-health-token", healthToken);
    }

    const isTelephony = path.startsWith("telephony");
    const isTestCallPost =
      request.method === "POST" &&
      (path === "telephony/test-call" || /(?:^|\/)test-call$/.test(path));

    if (isTestCallPost) {
      await wakeTelephonyApi(apiBase);
    }

    const init: RequestInit = {
      method: request.method,
      headers,
      cache: "no-store",
    };

    if (request.method !== "GET" && request.method !== "HEAD") {
      let bodyText = await request.text();
      if (isTestCallPost && bodyText.trim()) {
        try {
          const parsed = JSON.parse(bodyText) as Record<string, unknown>;
          if (typeof parsed.idempotencyKey !== "string" || parsed.idempotencyKey.length < 8) {
            parsed.idempotencyKey = crypto.randomUUID();
            bodyText = JSON.stringify(parsed);
          }
          headers.set("Idempotency-Key", String(parsed.idempotencyKey));
        } catch {
          /* leave body as-is */
        }
      }
      init.body = bodyText;
    }

    let upstream: Response;
    if (isTestCallPost) {
      upstream = await fetchTelephonyUpstream(url, init, { timeoutMs: UPSTREAM_TIMEOUT_MS });
    } else {
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        isTelephony ? UPSTREAM_TIMEOUT_MS : 25_000,
      );
      init.signal = controller.signal;
      try {
        upstream = await fetch(url, init);
      } finally {
        clearTimeout(timer);
      }
    }
    const body = await upstream.text();

    if (!body.trim()) {
      const empty = NextResponse.json(
        {
          success: false,
          error: {
            code: "EMPTY_UPSTREAM",
            message: isTelephony
              ? `Telephony API returned an empty response (HTTP ${upstream.status}). Often a cold start or SIP timeout — wait 30s and retry.`
              : `Upstream returned empty body (HTTP ${upstream.status}).`,
          },
        },
        { status: upstream.status >= 400 ? upstream.status : 502 },
      );
      return auth.kind === "live" ? withSessionCookies(empty, auth.token, auth.refreshed) : empty;
    }

    const proxied = new NextResponse(body, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") ?? "application/json",
        ...(upstream.headers.get("content-disposition")
          ? { "content-disposition": upstream.headers.get("content-disposition")! }
          : {}),
      },
    });
    return auth.kind === "live" ? withSessionCookies(proxied, auth.token, auth.refreshed) : proxied;
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        success: false,
        error: {
          code: timedOut ? "PROXY_TIMEOUT" : "PROXY_ERROR",
          message: timedOut
            ? "Upstream request timed out. For live SIP calls, wait for the API to wake and retry."
            : "Upstream request failed",
        },
      },
      { status: timedOut ? 504 : 502 },
    );
  }
}

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, ctx: Ctx) {
  const { path: segments } = await ctx.params;
  const path = normalizeProxyPath(segments);
  if (!path) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return proxy(request, path);
}

export async function GET(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}

export async function PUT(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}

export async function POST(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}

export async function DELETE(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}
