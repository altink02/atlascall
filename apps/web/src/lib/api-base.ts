/**
 * Server-side API base for Next route handlers / RSC / middleware.
 * Prefer API_URL; fall back to NEXT_PUBLIC_API_URL; never use localhost on Vercel.
 */
const PROD_API = "https://atlascall-api.onrender.com";

function normalizeBase(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function isLocalhost(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
  } catch {
    return /localhost|127\.0\.0\.1/.test(url);
  }
}

export function getApiBaseUrl(): string {
  const fromEnv =
    process.env.API_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    "";

  const onVercel = process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);
  const productionLike =
    onVercel ||
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production";

  if (fromEnv) {
    const base = normalizeBase(fromEnv);
    // Misconfigured secrets must not send prod traffic to the developer's laptop.
    if (productionLike && isLocalhost(base)) {
      return PROD_API;
    }
    return base;
  }

  if (productionLike) return PROD_API;
  return "http://localhost:4000";
}

/** Hostname only — safe to expose in diagnostics / UI errors. */
export function getApiBaseHost(): string {
  try {
    return new URL(getApiBaseUrl()).host;
  } catch {
    return "unknown";
  }
}
