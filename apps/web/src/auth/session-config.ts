export const AUTH_MODE_COOKIE = "atlascall_auth_mode";
export const ACCESS_TOKEN_COOKIE = "atlascall_access_token";
export const REFRESH_TOKEN_COOKIE = "atlascall_refresh_token";
export const SUPPORT_MODE_COOKIE = "atlascall_support_mode";

export type AuthMode = "demo" | "real";

/**
 * Shared cookie options for auth session.
 * In production, set Domain so apex + www share the session (prevents
 * "session expired" when Vercel redirects between hosts).
 */
function cookieDomain(): string | undefined {
  const explicit = process.env.COOKIE_DOMAIN?.trim();
  if (explicit) return explicit;

  const appUrl = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!appUrl) return undefined;
  try {
    const host = new URL(appUrl).hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".localhost")) return undefined;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return undefined;
    // parent domain so www + apex share cookies
    const parts = host.split(".");
    if (parts.length >= 2) {
      return `.${parts.slice(-2).join(".")}`;
    }
  } catch {
    /* ignore */
  }
  return undefined;
}

const domain = cookieDomain();

export const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  ...(domain ? { domain } : {}),
};
