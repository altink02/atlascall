import { getApiBaseUrl } from "@/lib/api-base";

/** Exchange a refresh token for a new access JWT. Returns null on failure. */
export async function refreshAccessToken(refreshToken: string): Promise<string | null> {
  const trimmed = refreshToken.trim();
  if (!trimmed) return null;
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refreshToken: trimmed }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as {
      data?: { accessToken?: string };
    } | null;
    const access = json?.data?.accessToken?.trim();
    return access || null;
  } catch {
    return null;
  }
}
