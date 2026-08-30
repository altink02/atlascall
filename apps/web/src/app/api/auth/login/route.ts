import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
  REFRESH_TOKEN_COOKIE,
} from "@/auth/session-config";
import { ROLE_COOKIE } from "@/auth/role-config";

const API_BASE = process.env.API_URL ?? "http://localhost:4000";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    // #region agent log
    fetch('http://127.0.0.1:7862/ingest/553f7a95-5de6-4969-9ed8-d662d97ce683',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'425c7d'},body:JSON.stringify({sessionId:'425c7d',location:'api/auth/login/route.ts:POST',message:'login attempt',data:{apiBase:API_BASE},timestamp:Date.now(),hypothesisId:'H2'})}).catch(()=>{});
    // #endregion

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

    const text = await res.text();
    let json: Record<string, unknown>;
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // #region agent log
      fetch('http://127.0.0.1:7862/ingest/553f7a95-5de6-4969-9ed8-d662d97ce683',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'425c7d'},body:JSON.stringify({sessionId:'425c7d',location:'api/auth/login/route.ts:parse',message:'non-json upstream',data:{status:res.status,preview:text.slice(0,120)},timestamp:Date.now(),hypothesisId:'H2'})}).catch(()=>{});
      // #endregion
      return NextResponse.json(
        { success: false, error: { code: "API_UNREACHABLE", message: "Authentication service unavailable" } },
        { status: 503 },
      );
    }

    if (!res.ok) {
      return NextResponse.json(json, { status: res.status });
    }

    const data = json.data as { accessToken: string; refreshToken?: string };
    if (!data?.accessToken) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_RESPONSE", message: "Invalid auth response" } },
        { status: 502 },
      );
    }

    const response = NextResponse.json({ success: true, data: json.data });
    response.cookies.set(AUTH_MODE_COOKIE, "real", { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 365 });
    response.cookies.set(ACCESS_TOKEN_COOKIE, data.accessToken, { ...COOKIE_OPTS, maxAge: 60 * 60 * 8 });
    if (data.refreshToken) {
      response.cookies.set(REFRESH_TOKEN_COOKIE, data.refreshToken, { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 7 });
    }
    response.cookies.delete(ROLE_COOKIE);
    return response;
  } catch (err) {
    // #region agent log
    fetch('http://127.0.0.1:7862/ingest/553f7a95-5de6-4969-9ed8-d662d97ce683',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'425c7d'},body:JSON.stringify({sessionId:'425c7d',location:'api/auth/login/route.ts:catch',message:'login route error',data:{err:err instanceof Error?err.message:'unknown'},timestamp:Date.now(),hypothesisId:'H2'})}).catch(()=>{});
    // #endregion
    return NextResponse.json(
      { success: false, error: { code: "LOGIN_ERROR", message: "Login request failed" } },
      { status: 503 },
    );
  }
}
