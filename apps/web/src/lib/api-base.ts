/**
 * Server-side API base for Next route handlers / RSC.
 * Prefer API_URL; fall back to NEXT_PUBLIC_API_URL for Vercel misconfig.
 */
export function getApiBaseUrl(): string {
  return (
    process.env.API_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    "http://localhost:4000"
  );
}
