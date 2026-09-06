import { NextResponse } from "next/server";
import { getApiBaseUrl } from "@/lib/api-base";

export async function GET() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/status`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const json = await res.json().catch(() => ({}));
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: { code: "API_UNREACHABLE", message: "API unreachable" } },
      { status: 503 },
    );
  }
}
