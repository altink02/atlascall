import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
} from "@/auth/session-config";
import { ROLE_COOKIE } from "@/auth/role-config";
import { can, type RoleCode } from "@atlascall/rbac";

const API_BASE = process.env.API_URL ?? "http://localhost:4000";

type Ctx = { params: Promise<{ callId: string }> };

async function authorized(): Promise<{ ok: true; token?: string } | { ok: false; status: number; error: string }> {
  const jar = await cookies();
  const mode = jar.get(AUTH_MODE_COOKIE)?.value;
  const role = (jar.get(ROLE_COOKIE)?.value ?? "AGENT") as RoleCode;
  const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;

  if (mode === "real" && !token) return { ok: false, status: 401, error: "Unauthorized" };
  if (role !== "PLATFORM_SUPER_ADMIN" && !can(role, "platform.integrations.manage")) {
    return { ok: false, status: 403, error: "Forbidden" };
  }
  return token ? { ok: true, token } : { ok: true };
}

export async function GET(_request: NextRequest, ctx: Ctx) {
  const auth = await authorized();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { callId } = await ctx.params;
  const headers: HeadersInit = {};
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  try {
    const upstream = await fetch(`${API_BASE}/telephony/test-call/${encodeURIComponent(callId)}`, {
      headers,
      cache: "no-store",
    });
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Upstream telephony API unreachable" }, { status: 502 });
  }
}

export async function POST(request: NextRequest, ctx: Ctx) {
  // hangup via POST .../hangup is a separate route; this catches misuse
  void request;
  void ctx;
  return NextResponse.json({ error: "Use POST /api/telephony/test-call/:id/hangup" }, { status: 405 });
}
