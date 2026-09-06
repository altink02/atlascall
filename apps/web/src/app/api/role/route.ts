import { NextResponse } from "next/server";
import { ROLE_COOKIE, DEMO_ROLES, DEFAULT_DEMO_ROLE } from "@/auth/role-config";
import { COOKIE_OPTS } from "@/auth/session-config";

const ALLOWED = new Set<string>(DEMO_ROLES);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { role?: string };
  const role = ALLOWED.has(body.role ?? "") ? (body.role as string) : DEFAULT_DEMO_ROLE;
  const res = NextResponse.json({ ok: true, role });
  res.cookies.set(ROLE_COOKIE, role, {
    ...COOKIE_OPTS,
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
