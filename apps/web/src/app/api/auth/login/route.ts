import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_MODE_COOKIE,
  COOKIE_OPTS,
  REFRESH_TOKEN_COOKIE,
} from "@/auth/session-config";
import { ROLE_COOKIE } from "@/auth/role-config";
import { getApiBaseUrl } from "@/lib/api-base";

const API_BASE = getApiBaseUrl();
const UPSTREAM_TIMEOUT_MS = 55_000;
const MAX_ATTEMPTS = 3;

type UpstreamOk = { ok: true; status: number; json: Record<string, unknown> };
type UpstreamFail = {
  ok: false;
  status: number;
  code: "API_TIMEOUT" | "API_UNREACHABLE";
  message: string;
};

async function postLogin(body: unknown, attempt: number): Promise<UpstreamOk | UpstreamFail> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    try {
      const json = JSON.parse(text) as Record<string, unknown>;
      return { ok: true, status: res.status, json };
    } catch {
      // Render free tier often returns HTML 502/503 while the service is waking.
      const retryable = res.status >= 500 || res.status === 429 || !res.ok;
      if (retryable && attempt + 1 < MAX_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        return postLogin(body, attempt + 1);
      }
      return {
        ok: false,
        status: 503,
        code: "API_UNREACHABLE",
        message:
          "Authentication service is waking up or returned a non-JSON response. Wait ~30s and try again.",
      };
    }
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    if (!isTimeout && attempt + 1 < MAX_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      return postLogin(body, attempt + 1);
    }
    return {
      ok: false,
      status: isTimeout ? 504 : 503,
      code: isTimeout ? "API_TIMEOUT" : "API_UNREACHABLE",
      message: isTimeout
        ? "The server is waking up — wait 30 seconds and try again."
        : "Authentication service unavailable. The API may be starting up.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const upstream = await postLogin(body, 0);

    if (!upstream.ok) {
      return NextResponse.json(
        { success: false, error: { code: upstream.code, message: upstream.message } },
        { status: upstream.status },
      );
    }

    const { status, json } = upstream;
    if (status < 200 || status >= 300) {
      return NextResponse.json(json, { status });
    }

    const data = json.data as { accessToken: string; refreshToken?: string } | undefined;
    if (!data?.accessToken) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_RESPONSE", message: "Invalid auth response" } },
        { status: 502 },
      );
    }

    const response = NextResponse.json({ success: true, data: json.data });
    response.cookies.set(AUTH_MODE_COOKIE, "real", { ...COOKIE_OPTS, maxAge: 60 * 60 * 24 * 365 });
    response.cookies.set(ACCESS_TOKEN_COOKIE, data.accessToken, {
      ...COOKIE_OPTS,
      maxAge: 60 * 60 * 8,
    });
    if (data.refreshToken) {
      response.cookies.set(REFRESH_TOKEN_COOKIE, data.refreshToken, {
        ...COOKIE_OPTS,
        maxAge: 60 * 60 * 24 * 7,
      });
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
