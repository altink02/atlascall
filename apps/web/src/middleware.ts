import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
  REFRESH_TOKEN_COOKIE,
} from "@/auth/session-config";
import { DEFAULT_DEMO_ROLE, ROLE_COOKIE } from "@/auth/role-config";
import { refreshAccessToken } from "@/auth/refresh-access-token";

const DEMO_MAX_AGE = 60 * 60 * 24 * 365;
const ACCESS_MAX_AGE = 60 * 60 * 8;

/** Entering demo must clear JWTs so /app never sees mode=demo + leftover token. */
function withDemoCookies(res: NextResponse): NextResponse {
  res.cookies.set(AUTH_MODE_COOKIE, "demo", { ...COOKIE_OPTS, maxAge: DEMO_MAX_AGE });
  res.cookies.set(ROLE_COOKIE, DEFAULT_DEMO_ROLE, { ...COOKIE_OPTS, maxAge: DEMO_MAX_AGE });
  res.cookies.set(ACCESS_TOKEN_COOKIE, "", { ...COOKIE_OPTS, maxAge: 0 });
  res.cookies.set(REFRESH_TOKEN_COOKIE, "", { ...COOKIE_OPTS, maxAge: 0 });
  return res;
}

function withRealAppHeaders(request: NextRequest): NextResponse {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-app-base", "/app");
  requestHeaders.delete("x-demo-scope");
  return NextResponse.next({ request: { headers: requestHeaders } });
}

function attachLiveSession(res: NextResponse, accessToken: string): NextResponse {
  res.cookies.set(AUTH_MODE_COOKIE, "real", { ...COOKIE_OPTS, maxAge: DEMO_MAX_AGE });
  res.cookies.set(ACCESS_TOKEN_COOKIE, accessToken, { ...COOKIE_OPTS, maxAge: ACCESS_MAX_AGE });
  res.cookies.set(ROLE_COOKIE, "", { ...COOKIE_OPTS, maxAge: 0 });
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/demo" || pathname === "/demo/") {
    const url = request.nextUrl.clone();
    url.pathname = "/demo/app";
    return withDemoCookies(NextResponse.redirect(url));
  }

  if (pathname.startsWith("/demo/app")) {
    const rewritePath = pathname.replace(/^\/demo\/app/, "/app") || "/app";
    const url = request.nextUrl.clone();
    url.pathname = rewritePath;
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-app-base", "/demo/app");
    requestHeaders.set("x-demo-scope", "1");
    const res = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    return withDemoCookies(res);
  }

  if (pathname.startsWith("/app")) {
    let token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value?.trim() || "";
    const refresh = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value?.trim() || "";
    const mode = request.cookies.get(AUTH_MODE_COOKIE)?.value;

    // Prefer a valid JWT over a stale demo cookie (fixes "module click logs me out").
    if (token) {
      const res = withRealAppHeaders(request);
      // Always repair mode when a JWT is present — proxy used to omit Authorization when mode≠real.
      if (mode !== "real") {
        return attachLiveSession(res, token);
      }
      return res;
    }

    if (refresh) {
      const next = await refreshAccessToken(refresh);
      if (next) {
        return attachLiveSession(withRealAppHeaders(request), next);
      }
    }

    if (mode === "demo") {
      const url = request.nextUrl.clone();
      url.pathname = pathname.replace(/^\/app/, "/demo/app") || "/demo/app";
      return NextResponse.redirect(url);
    }

    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/demo", "/demo/:path*"],
};
