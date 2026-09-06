export const ROLE_COOKIE = "atlascall_role";
export const DEFAULT_DEMO_ROLE = "TENANT_ADMIN" as const;

/** Roles allowed in demo mode (production-safe) */
export const DEMO_ROLES = ["TENANT_ADMIN", "SUPERVISOR", "AGENT", "VIEWER"] as const;
