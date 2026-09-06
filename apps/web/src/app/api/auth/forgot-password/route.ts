import { NextRequest, NextResponse } from "next/server";
import { getApiBaseUrl } from "@/lib/api-base";

const API_BASE = getApiBaseUrl();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const json = await res.json().catch(() => ({
      success: false,
      error: { code: "BAD_RESPONSE", message: "Invalid upstream response" },
    }));
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "API_UNREACHABLE", message: "Authentication service unavailable" },
      },
      { status: 503 },
    );
  }
}
