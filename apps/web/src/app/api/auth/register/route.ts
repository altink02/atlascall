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
  const body = await request.json();

  const registerRes = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const registerJson = await registerRes.json();
  if (!registerRes.ok) {
    return NextResponse.json(registerJson, { status: registerRes.status });
  }

  const loginRes = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: body.email, password: body.password }),
  });
  const loginJson = await loginRes.json();
  if (!loginRes.ok) {
    return NextResponse.json({
      success: true,
      data: registerJson.data,
      message: "Account created. Please sign in.",
    });
  }

  const { accessToken, refreshToken } = loginJson.data as {
    accessToken: string;
    refreshToken: string;
  };

  const response = NextResponse.json({ success: true, data: loginJson.data });
  response.cookies.set(AUTH_MODE_COOKIE, "real", { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 365 });
  response.cookies.set(ACCESS_TOKEN_COOKIE, accessToken, { ...COOKIE_OPTS, maxAge: 60 * 60 * 8 });
  if (refreshToken) {
    response.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken, { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 7 });
  }
  response.cookies.delete(ROLE_COOKIE);
  return response;
}
