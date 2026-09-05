import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
  REFRESH_TOKEN_COOKIE,
  SUPPORT_MODE_COOKIE,
} from "@/auth/session-config";
import { ROLE_COOKIE } from "@/auth/role-config";

export const SUPPORT_BACKUP_COOKIE = "atlascall_support_backup";
export { SUPPORT_MODE_COOKIE };

/**
 * Enter support impersonation: swap access cookie to short-lived target token,
 * stash platform admin cookies for exit. No refresh token while impersonating.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    accessToken?: string;
    role?: string;
    targetEmail?: string;
  } | null;
  if (!body?.accessToken || !body.role) {
    return NextResponse.json({ error: "accessToken and role required" }, { status: 400 });
  }

  const jar = await cookies();
  const backup = {
    access: jar.get(ACCESS_TOKEN_COOKIE)?.value ?? null,
    refresh: jar.get(REFRESH_TOKEN_COOKIE)?.value ?? null,
    role: jar.get(ROLE_COOKIE)?.value ?? null,
  };

  const res = NextResponse.json({
    success: true,
    data: { supportMode: true, targetEmail: body.targetEmail ?? null },
  });

  res.cookies.set(SUPPORT_BACKUP_COOKIE, JSON.stringify(backup), {
    ...COOKIE_OPTS,
    maxAge: 60 * 30,
  });
  res.cookies.set(ACCESS_TOKEN_COOKIE, body.accessToken, {
    ...COOKIE_OPTS,
    maxAge: 60 * 20,
  });
  res.cookies.set(REFRESH_TOKEN_COOKIE, "", { ...COOKIE_OPTS, maxAge: 0 });
  res.cookies.set(ROLE_COOKIE, body.role, { ...COOKIE_OPTS, httpOnly: false, maxAge: 60 * 20 });
  res.cookies.set(AUTH_MODE_COOKIE, "real", { ...COOKIE_OPTS, httpOnly: false, maxAge: 60 * 20 });
  res.cookies.set(SUPPORT_MODE_COOKIE, body.targetEmail ?? "1", {
    ...COOKIE_OPTS,
    httpOnly: false,
    maxAge: 60 * 20,
  });

  return res;
}
