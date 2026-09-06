import { NextResponse } from "next/server";
import { getApiBaseUrl } from "@/lib/api-base";

export async function GET() {
  const apiBase = getApiBaseUrl();
  const apiHost = (() => {
    try {
      return new URL(apiBase).host;
    } catch {
      return "invalid";
    }
  })();
  try {
    const res = await fetch(`${apiBase}/auth/status`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const json = await res.json().catch(() => ({}));
    return NextResponse.json({ ...json, meta: { apiHost } }, { status: res.status });
  } catch {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: { code: "API_UNREACHABLE", message: "API unreachable" },
        meta: { apiHost },
      },
      { status: 503 },
    );
  }
}
