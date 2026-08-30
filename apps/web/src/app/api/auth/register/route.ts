import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
  REFRESH_TOKEN_COOKIE,
} from "@/auth/session-config";
import { ROLE_COOKIE } from "@/auth/role-config";

const API_BASE = process.env.API_URL ?? "http://localhost:4000";

async function safeJson(res: Response): Promise<Record<string, unknown> | null> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const registerRes = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const registerJson = await safeJson(registerRes);
    if (!registerJson) {
      return NextResponse.json(
        { success: false, error: { code: "API_UNREACHABLE", message: "Registration service unavailable" } },
        { status: 503 },
      );
    }
    if (!registerRes.ok) {
      return NextResponse.json(registerJson, { status: registerRes.status });
    }

    const loginRes = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: body.email, password: body.password }),
    });
    const loginJson = await safeJson(loginRes);
    if (!loginJson || !loginRes.ok) {
      return NextResponse.json({
        success: true,
        data: (registerJson as { data?: unknown }).data,
        message: "Account created. Please sign in.",
      });
    }

    const data = loginJson.data as { accessToken: string; refreshToken?: string };
    if (!data?.accessToken) {
      return NextResponse.json({
        success: true,
        data: (registerJson as { data?: unknown }).data,
        message: "Account created. Please sign in.",
      });
    }

    const response = NextResponse.json({ success: true, data: loginJson.data });
    response.cookies.set(AUTH_MODE_COOKIE, "real", { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 365 });
    response.cookies.set(ACCESS_TOKEN_COOKIE, data.accessToken, { ...COOKIE_OPTS, maxAge: 60 * 60 * 8 });
    if (data.refreshToken) {
      response.cookies.set(REFRESH_TOKEN_COOKIE, data.refreshToken, { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 7 });
    }
    response.cookies.delete(ROLE_COOKIE);
    return response;
  } catch (err) {
    // #region agent log
    fetch('http://127.0.0.1:7862/ingest/553f7a95-5de6-4969-9ed8-d662d97ce683',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'425c7d'},body:JSON.stringify({sessionId:'425c7d',location:'api/auth/register/route.ts:catch',message:'register route error',data:{err:err instanceof Error?err.message:'unknown'},timestamp:Date.now(),hypothesisId:'H3'})}).catch(()=>{});
    // #endregion
    return NextResponse.json(
      { success: false, error: { code: "REGISTER_ERROR", message: "Registration request failed" } },
      { status: 503 },
    );
  }
}
