import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
} from "@/auth/session-config";
import { DEFAULT_DEMO_ROLE, ROLE_COOKIE } from "@/auth/role-config";

const DEMO_MAX_AGE = 60 * 60 * 24 * 365;

function withDemoCookies(res: NextResponse): NextResponse {
  res.cookies.set(AUTH_MODE_COOKIE, "demo", { ...COOKIE_OPTS, maxAge: DEMO_MAX_AGE });
  res.cookies.set(ROLE_COOKIE, DEFAULT_DEMO_ROLE, { ...COOKIE_OPTS, maxAge: DEMO_MAX_AGE });
  return res;
}

export function middleware(request: NextRequest) {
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
    const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
    const mode = request.cookies.get(AUTH_MODE_COOKIE)?.value;
    if (!token || mode === "demo") {
      if (mode === "demo" && !token) {
        const url = request.nextUrl.clone();
        url.pathname = pathname.replace(/^\/app/, "/demo/app") || "/demo/app";
        return NextResponse.redirect(url);
      }
      const login = request.nextUrl.clone();
      login.pathname = "/login";
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-app-base", "/app");
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/demo", "/demo/:path*"],
};
