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

export async function POST(_request: NextRequest, ctx: Ctx) {
  const jar = await cookies();
  const mode = jar.get(AUTH_MODE_COOKIE)?.value;
  const role = (jar.get(ROLE_COOKIE)?.value ?? "AGENT") as RoleCode;
  const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;

  if (mode === "real" && !token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (role !== "PLATFORM_SUPER_ADMIN" && !can(role, "platform.integrations.manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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
    return new NextResponse(text, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Upstream telephony API unreachable" }, { status: 502 });
  }
}
