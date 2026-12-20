/**
 * Should the web proxy attach the platform's internal health token?
 *
 * The proxy runs with the deployment's `HEALTH_INTERNAL_SECRET`, so any caller
 * that reaches it can ask the API for `/health/detail` with a valid token. That
 * is only acceptable for an authenticated platform operator. In demo mode the
 * role comes from an *unsigned* cookie the visitor controls, so trusting it here
 * would let anyone read internal component health (provider state, database
 * reachability, queue depth) with no credentials at all.
 */
export type ProxyAuthKind = "live" | "demo" | "unauthorized" | "unavailable";

export function shouldAttachHealthToken(input: {
  path: string;
  authKind: ProxyAuthKind;
  role: string;
}): boolean {
  const isHealthPath = input.path === "health" || input.path.startsWith("health/");
  if (!isHealthPath) return false;
  if (input.authKind !== "live") return false;
  return input.role === "PLATFORM_SUPER_ADMIN";
}
