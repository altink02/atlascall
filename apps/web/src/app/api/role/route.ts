import { NextResponse } from "next/server";
import { ROLE_COOKIE, DEMO_ROLES } from "@/auth/role-config";
import { COOKIE_OPTS } from "@/auth/session-config";

const ALLOWED = new Set<string>([
  "PLATFORM_SUPER_ADMIN",
  "TENANT_ADMIN",
  "SUPERVISOR",
  "AGENT",
]);

const PROD_DEMO = new Set<string>(DEMO_ROLES);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { role?: string };
  const isProd = process.env.NODE_ENV === "production";
  const pool = isProd ? PROD_DEMO : ALLOWED;
  const role = pool.has(body.role ?? "") ? (body.role as string) : "TENANT_ADMIN";
  const res = NextResponse.json({ ok: true, role });
  res.cookies.set(ROLE_COOKIE, role, {
    ...COOKIE_OPTS,
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
