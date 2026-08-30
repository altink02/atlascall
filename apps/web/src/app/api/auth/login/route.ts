import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
  REFRESH_TOKEN_COOKIE,
} from "@/auth/session-config";
import { ROLE_COOKIE } from "@/auth/role-config";

const API_BASE = process.env.API_URL ?? "http://localhost:4000";
const UPSTREAM_TIMEOUT_MS = 55_000;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    let res: Response;
    try {
      res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "AbortError";
      return NextResponse.json(
        {
          success: false,
          error: {
            code: isTimeout ? "API_TIMEOUT" : "API_UNREACHABLE",
            message: isTimeout
              ? "The server is waking up — wait 30 seconds and try again."
              : "Authentication service unavailable. The API may be starting up.",
          },
        },
        { status: isTimeout ? 504 : 503 },
      );
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text();
    let json: Record<string, unknown>;
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "API_UNREACHABLE",
            message: "Authentication service returned an invalid response.",
          },
        },
        { status: 503 },
      );
    }

    if (!res.ok) {
      return NextResponse.json(json, { status: res.status });
    }

    const data = json.data as { accessToken: string; refreshToken?: string };
    if (!data?.accessToken) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_RESPONSE", message: "Invalid auth response" } },
        { status: 502 },
      );
    }

    const response = NextResponse.json({ success: true, data: json.data });
    response.cookies.set(AUTH_MODE_COOKIE, "real", { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 365 });
    response.cookies.set(ACCESS_TOKEN_COOKIE, data.accessToken, { ...COOKIE_OPTS, maxAge: 60 * 60 * 8 });
    if (data.refreshToken) {
      response.cookies.set(REFRESH_TOKEN_COOKIE, data.refreshToken, { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 7 });
    }
    response.cookies.delete(ROLE_COOKIE);
    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "LOGIN_ERROR", message: "Login request failed" } },
      { status: 503 },
    );
  }
}
