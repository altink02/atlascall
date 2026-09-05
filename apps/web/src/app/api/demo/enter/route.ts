import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
  REFRESH_TOKEN_COOKIE,
} from "@/auth/session-config";
import { DEFAULT_DEMO_ROLE, ROLE_COOKIE } from "@/auth/role-config";

export async function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/demo/app", request.url));
  response.cookies.set(AUTH_MODE_COOKIE, "demo", { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 365 });
  response.cookies.set(ROLE_COOKIE, DEFAULT_DEMO_ROLE, { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 365 });
  response.cookies.delete(ACCESS_TOKEN_COOKIE);
  response.cookies.delete(REFRESH_TOKEN_COOKIE);
  return response;
}

export async function POST() {
  const response = NextResponse.json({ success: true, data: { redirectTo: "/demo/app" } });
  response.cookies.set(AUTH_MODE_COOKIE, "demo", { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 365 });
  response.cookies.set(ROLE_COOKIE, DEFAULT_DEMO_ROLE, { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 365 });
  response.cookies.delete(ACCESS_TOKEN_COOKIE);
  response.cookies.delete(REFRESH_TOKEN_COOKIE);
  return response;
}
