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

export const maxDuration = 60;

const API_BASE = getApiBaseUrl();

type Ctx = { params: Promise<{ callId: string }> };

function allowHangup(role: RoleCode): boolean {
  return (
    role === "PLATFORM_SUPER_ADMIN" ||
    can(role, "platform.integrations.manage") ||
    can(role, "tenant.telephony.manage") ||
    can(role, "agent.dial")
  );
}

export async function POST(_request: NextRequest, ctx: Ctx) {
  const jar = await cookies();
  const mode = jar.get(AUTH_MODE_COOKIE)?.value;
  const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;
  const soft = token ? decodeAccessTokenClaims(token) : null;
  const role = (soft?.role ?? jar.get(ROLE_COOKIE)?.value ?? "AGENT") as RoleCode;

  if (mode === "real" && !token) {
    return NextResponse.json({ success: false, error: { message: "Unauthorized" } }, { status: 401 });
  }
  if (!allowHangup(role)) {
    return NextResponse.json({ success: false, error: { message: "Forbidden" } }, { status: 403 });
  }

  const { callId } = await ctx.params;
  const headers: HeadersInit = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const upstream = await fetch(
      `${API_BASE}/telephony/test-call/${encodeURIComponent(callId)}/hangup`,
      { method: "POST", headers, cache: "no-store" },
    );
    const text = await upstream.text();
    if (!text.trim()) {
      return NextResponse.json(
        { success: true, data: { callId, status: "ended" } },
        { status: 200 },
      );
    }
    return new NextResponse(text, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: { message: "Upstream telephony API unreachable" } },
      { status: 502 },
    );
  }
}
