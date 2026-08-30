import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ROLE_COOKIE } from "@/auth/role-config";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
} from "@/auth/session-config";
import { can, type RoleCode } from "@atlascall/rbac";

const API_BASE = process.env.API_URL ?? "http://localhost:4000";

function allowedForRole(path: string, role: RoleCode, method: string): boolean {
  if (path.startsWith("users")) {
    return can(role, "tenant.users.manage") || role === "PLATFORM_SUPER_ADMIN";
  }
  if (path.startsWith("admin/integrations")) {
    return can(role, "platform.integrations.manage");
  }
  if (path.startsWith("numbers/")) {
    return (
      can(role, "platform.numbers.global") ||
      can(role, "tenant.numbers.assign") ||
      can(role, "tenant.settings.manage")
    );
  }
  if (path.startsWith("billing/")) {
    return (
      can(role, "tenant.billing.view") ||
      can(role, "platform.billing.manage")
    );
  }
  if (path.startsWith("support/")) {
    return true;
  }
  if (path.startsWith("scripts")) {
    if (method === "GET") return true;
    return (
      role === "TENANT_ADMIN" ||
      role === "SUPERVISOR" ||
      role === "PLATFORM_SUPER_ADMIN"
    );
  }
  return false;
}

async function safeJson(res: Response): Promise<Record<string, unknown> | null> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function proxy(request: NextRequest, path: string) {
  try {
    const jar = await cookies();
    const mode = jar.get(AUTH_MODE_COOKIE)?.value;
    const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;

    let role: RoleCode;
    if (mode === "real" && token) {
      const meRes = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!meRes.ok) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const meJson = await safeJson(meRes);
      if (!meJson?.data) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      role = (meJson.data as { role: RoleCode }).role;
    } else {
      role = (jar.get(ROLE_COOKIE)?.value ?? "AGENT") as RoleCode;
    }

    if (!allowedForRole(path, role, request.method)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const url = `${API_BASE}/${path}${request.nextUrl.search}`;
    const headers = new Headers();
    const contentType = request.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);
    if (mode === "real" && token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const init: RequestInit = {
      method: request.method,
      headers,
      cache: "no-store",
    };

    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = await request.text();
    }

    const upstream = await fetch(url, init);
    const body = await upstream.text();

    return new NextResponse(body, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") ?? "application/json",
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "PROXY_ERROR", message: "Upstream request failed" } },
      { status: 502 },
    );
  }
}

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxy(request, path.join("/"));
}

export async function GET(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}

export async function PUT(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}

export async function POST(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}

export async function DELETE(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}
