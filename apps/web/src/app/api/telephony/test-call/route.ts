import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
} from "@/auth/session-config";
import { ROLE_COOKIE } from "@/auth/role-config";
import { can, type RoleCode } from "@atlascall/rbac";

const API_BASE = process.env.API_URL ?? "http://localhost:4000";

/**
 * POST /api/telephony/test-call
 * Server-side only — SIP password never reaches the browser.
 */
export async function POST(request: NextRequest) {
  const jar = await cookies();
  const mode = jar.get(AUTH_MODE_COOKIE)?.value;
  const role = (jar.get(ROLE_COOKIE)?.value ?? "AGENT") as RoleCode;
  const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;

  if (mode !== "real" || !token) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Real login required for SIP test calls. Demo mode cannot access the CommPeak trunk.",
      },
      { status: 401 },
    );
  }

  if (
    !can(role, "platform.integrations.manage") &&
    !can(role, "tenant.telephony.manage") &&
    !can(role, "agent.dial") &&
    role !== "PLATFORM_SUPER_ADMIN"
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${API_BASE}/telephony/test-call`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { error: "Upstream telephony API unreachable" },
      { status: 502 },
    );
  }
}
