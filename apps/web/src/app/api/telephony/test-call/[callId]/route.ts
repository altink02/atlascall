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

export const maxDuration = 15;


type Ctx = { params: Promise<{ callId: string }> };

function allowTelephony(role: RoleCode): boolean {
  return (
    role === "PLATFORM_SUPER_ADMIN" ||
    can(role, "platform.integrations.manage") ||
    can(role, "tenant.telephony.manage") ||
    can(role, "agent.dial") ||
    can(role, "ops.calls.view")
  );
}

async function resolveRole(token: string | undefined, cookieRole: string | undefined): Promise<RoleCode> {
  if (token) {
    const soft = decodeAccessTokenClaims(token);
    if (soft?.role) return soft.role;
  }
  return (cookieRole as RoleCode | undefined) ?? "AGENT";
}

export async function GET(_request: NextRequest, ctx: Ctx) {
  const jar = await cookies();
  const mode = jar.get(AUTH_MODE_COOKIE)?.value;
  const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;
  const role = await resolveRole(token, jar.get(ROLE_COOKIE)?.value);

  if (mode === "real" && !token) {
    return NextResponse.json({ success: false, error: { message: "Unauthorized" } }, { status: 401 });
  }
  if (!allowTelephony(role)) {
    return NextResponse.json({ success: false, error: { message: "Forbidden" } }, { status: 403 });
  }

  const { callId } = await ctx.params;
  const headers: HeadersInit = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    let upstream: Response;
    try {
      upstream = await fetch(
        `${getApiBaseUrl()}/telephony/test-call/${encodeURIComponent(callId)}`,
        { headers, cache: "no-store", signal: controller.signal },
      );
    } finally {
      clearTimeout(timer);
    }
    const text = await upstream.text();
    if (!text.trim()) {
      return NextResponse.json(
        { success: false, error: { message: `Empty status response (HTTP ${upstream.status})` } },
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
          message: timedOut
            ? "Telephony status timed out — retry shortly."
            : "Upstream telephony API unreachable",
        },
      },
      { status: timedOut ? 504 : 502 },
    );
  }
}

export async function POST(request: NextRequest, ctx: Ctx) {
  void request;
  void ctx;
  return NextResponse.json(
    { success: false, error: { message: "Use POST /api/telephony/test-call/:id/hangup" } },
    { status: 405 },
  );
}
