import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
  REFRESH_TOKEN_COOKIE,
} from "@/auth/session-config";
import { ROLE_COOKIE } from "@/auth/role-config";
import { SUPPORT_BACKUP_COOKIE, SUPPORT_MODE_COOKIE } from "../support-session/route";

/** Exit support impersonation and restore platform admin cookies. */
export async function POST() {
  const jar = await cookies();
  const raw = jar.get(SUPPORT_BACKUP_COOKIE)?.value;
  type SupportBackup = { access: string | null; refresh: string | null; role: string | null };
  let backup: SupportBackup | null = null;
  if (raw) {
    try {
      backup = JSON.parse(raw) as SupportBackup;
    } catch {
      backup = null;
    }
  }

  const res = NextResponse.json({ success: true, data: { supportMode: false } });
  res.cookies.set(SUPPORT_BACKUP_COOKIE, "", { ...COOKIE_OPTS, maxAge: 0 });
  res.cookies.set(SUPPORT_MODE_COOKIE, "", { ...COOKIE_OPTS, httpOnly: false, maxAge: 0 });

  if (backup?.access) {
    res.cookies.set(ACCESS_TOKEN_COOKIE, backup.access, {
      ...COOKIE_OPTS,
      maxAge: 60 * 60 * 8,
    });
    if (backup.refresh) {
      res.cookies.set(REFRESH_TOKEN_COOKIE, backup.refresh, {
        ...COOKIE_OPTS,
        maxAge: 60 * 60 * 24 * 7,
      });
    }
    if (backup.role) {
      res.cookies.set(ROLE_COOKIE, backup.role, {
        ...COOKIE_OPTS,
        httpOnly: false,
        maxAge: 60 * 60 * 8,
      });
    }
    res.cookies.set(AUTH_MODE_COOKIE, "real", {
      ...COOKIE_OPTS,
      httpOnly: false,
      maxAge: 60 * 60 * 8,
    });
  } else {
    res.cookies.set(ACCESS_TOKEN_COOKIE, "", { ...COOKIE_OPTS, maxAge: 0 });
    res.cookies.set(REFRESH_TOKEN_COOKIE, "", { ...COOKIE_OPTS, maxAge: 0 });
    res.cookies.set(ROLE_COOKIE, "", { ...COOKIE_OPTS, httpOnly: false, maxAge: 0 });
  }

  return res;
}
