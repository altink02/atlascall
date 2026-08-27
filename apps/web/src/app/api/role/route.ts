import { NextResponse } from "next/server";
import { ROLE_COOKIE } from "@/auth/role-config";

const ALLOWED = new Set([
  "PLATFORM_SUPER_ADMIN",
  "TENANT_ADMIN",
  "SUPERVISOR",
  "AGENT",
]);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { role?: string };
  const role = ALLOWED.has(body.role ?? "")
    ? (body.role as string)
    : "PLATFORM_SUPER_ADMIN";
  const res = NextResponse.json({ ok: true, role });
  res.cookies.set(ROLE_COOKIE, role, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return res;
}
