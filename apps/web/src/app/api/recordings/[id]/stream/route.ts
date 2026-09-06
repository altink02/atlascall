import { NextRequest, NextResponse } from "next/server";

import { getApiBaseUrl } from "@/lib/api-base";

const API_BASE = getApiBaseUrl();

type Ctx = { params: Promise<{ id: string }> };

/** Proxy signed recording stream (OpenTeleCRM playback pattern). */
export async function GET(request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const qs = request.nextUrl.searchParams.toString();
  const url = `${API_BASE}/recordings/${id}/stream${qs ? `?${qs}` : ""}`;

  try {
    const upstream = await fetch(url, { cache: "no-store" });
    const body = await upstream.arrayBuffer();
    return new NextResponse(body, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") ?? "audio/wav",
        "cache-control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Stream failed" }, { status: 502 });
  }
}
