/**
 * CORS allow-list resolution.
 *
 * The API previously hard-coded deployment hostnames in main.ts, so any new
 * environment (preview deploy, custom domain, staging) had to edit source to
 * log in. Origins now come from configuration:
 *
 *   APP_URL              primary web origin (may be a comma-separated list)
 *   CORS_ORIGINS         additional exact origins (comma-separated)
 *   CORS_EXTRA_ORIGINS   alias kept for backwards compatibility
 *
 * The apex/www twin of every configured host is added automatically, because
 * `https://example.com` and `https://www.example.com` are separate origins and
 * the app redirects between them.
 */
const LOCAL_DEV_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3001",
];

function normalize(origin: string): string {
  return origin.trim().replace(/\/+$/, "");
}

function withWwwTwin(origin: string): string[] {
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    const twin = host.startsWith("www.")
      ? `${url.protocol}//${host.slice(4)}`
      : `${url.protocol}//www.${host}`;
    // Only http(s) origins with a real dual-stack pair; skip IPs and localhost.
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host === "localhost") return [origin];
    return [origin, normalize(twin)];
  } catch {
    return [origin];
  }
}

export function resolveCorsOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const configured = [env.APP_URL, env.CORS_ORIGINS, env.CORS_EXTRA_ORIGINS]
    .flatMap((value) => (value ?? "").split(","))
    .map(normalize)
    .filter((value) => /^https?:\/\/[^/\s]+/i.test(value));

  const origins = new Set<string>();
  for (const origin of configured) {
    for (const candidate of withWwwTwin(origin)) origins.add(candidate);
  }

  if (env.NODE_ENV !== "production") {
    for (const origin of LOCAL_DEV_ORIGINS) origins.add(origin);
  }

  return [...origins];
}

/** Whether a browser origin is allowed to call the API with credentials. */
export function isOriginAllowed(origin: string | undefined, allowed: string[]): boolean {
  // Same-origin/server-to-server requests send no Origin header.
  if (!origin) return true;
  return allowed.includes(normalize(origin));
}
