import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
} from "@/auth/session-config";
import { ROLE_COOKIE } from "@/auth/role-config";
import { can, type RoleCode } from "@atlascall/rbac";
import { decodeAccessTokenClaims } from "@/auth/access-token-claims";
import { getApiBaseUrl } from "@/lib/api-base";
import { fetchTelephonyUpstream, wakeTelephonyApi } from "@/lib/telephony/cold-start";

export const maxDuration = 60;

const API_BASE = getApiBaseUrl();
const UPSTREAM_TIMEOUT_MS = 55_000;

async function resolveRole(token: string | undefined, cookieRole: string | undefined): Promise<RoleCode | null> {
  if (!token) return (cookieRole as RoleCode | undefined) ?? null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    const meRes = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (meRes.ok) {
      const text = await meRes.text();
      try {
        const json = JSON.parse(text) as { data?: { role?: RoleCode } };
        if (json.data?.role) return json.data.role;
      } catch {
        /* fall through */
      }
    }
  } catch {
    /* fall through to JWT claims */
  }
  const soft = decodeAccessTokenClaims(token);
  return soft?.role ?? ((cookieRole as RoleCode | undefined) ?? null);
}

/**
 * POST /api/telephony/test-call
 * Server-side only — SIP password never reaches the browser.
 * Wakes a sleeping API, then proxies. SIP INVITE runs in the background on the API.
 */
export async function POST(request: NextRequest) {
  const jar = await cookies();
  const mode = jar.get(AUTH_MODE_COOKIE)?.value;
  const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;
  const cookieRole = jar.get(ROLE_COOKIE)?.value;

  if (mode !== "real" || !token) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message:
            "Real login required for SIP test calls. Demo mode cannot access the CommPeak trunk.",
        },
      },
      { status: 401 },
    );
  }

  const role = await resolveRole(token, cookieRole);
  if (!role) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
      { status: 401 },
    );
  }

  if (
    !can(role, "platform.integrations.manage") &&
    !can(role, "tenant.telephony.manage") &&
    !can(role, "agent.dial") &&
    role !== "PLATFORM_SUPER_ADMIN"
  ) {
    return NextResponse.json(
      { success: false, error: { code: "FORBIDDEN", message: "Forbidden" } },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "Invalid JSON body" } },
      { status: 400 },
    );
  }

  try {
    await wakeTelephonyApi(API_BASE);
    const payload =
      body && typeof body === "object" && !Array.isArray(body)
        ? { ...(body as Record<string, unknown>) }
        : {};
    if (typeof payload.idempotencyKey !== "string" || payload.idempotencyKey.length < 8) {
      payload.idempotencyKey = crypto.randomUUID();
    }

    const upstream = await fetchTelephonyUpstream(
      `${API_BASE}/telephony/test-call`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${token}`,
          "Idempotency-Key": String(payload.idempotencyKey),
        },
        body: JSON.stringify(payload),
      },
      { timeoutMs: UPSTREAM_TIMEOUT_MS },
    );

    const text = await upstream.text();
    if (!text.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "EMPTY_UPSTREAM",
            message:
              upstream.status >= 500
                ? "Telephony API returned an empty error (often a cold start or SIP timeout). Wait 30s and retry."
                : `Telephony API returned empty body (HTTP ${upstream.status}).`,
          },
        },
        { status: upstream.status >= 400 ? upstream.status : 502 },
      );
    }

    return new NextResponse(text, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        success: false,
        error: {
          code: timedOut ? "API_TIMEOUT" : "API_UNREACHABLE",
          message: timedOut
            ? "Outbound call timed out waiting for the SIP provider. Check CommPeak registration and try again."
            : "Upstream telephony API unreachable. The API may be starting up — wait 30 seconds and retry.",
        },
      },
      { status: timedOut ? 504 : 502 },
    );
  }
}
