/** Production vs demo URL prefix for the product shell. */
export type AppBasePath = "/app" | "/demo/app";

export function isDemoBasePath(base: string | undefined | null): base is "/demo/app" {
  return base === "/demo/app";
}

export function appHref(base: AppBasePath | string, path = ""): string {
  const root = base === "/demo/app" ? "/demo/app" : "/app";
  if (!path || path === "/") return root;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  // Avoid double /app when callers pass full /app/... paths
  if (normalized.startsWith("/app/") || normalized === "/app") {
    return `${root}${normalized.slice("/app".length) || ""}`;
  }
  if (normalized.startsWith("/demo/app")) {
    return normalized;
  }
  return `${root}${normalized}`;
}

export function detectBasePathFromPathname(pathname: string): AppBasePath {
  return pathname.startsWith("/demo") ? "/demo/app" : "/app";
}
