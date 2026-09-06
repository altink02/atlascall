export const ROLE_COOKIE = "atlascall_role";
export const DEFAULT_DEMO_ROLE = "TENANT_ADMIN" as const;

/** Roles allowed in demo View As (including platform for admin UX preview). */
export const DEMO_ROLES = [
  "PLATFORM_SUPER_ADMIN",
  "TENANT_ADMIN",
  "SUPERVISOR",
  "AGENT",
  "VIEWER",
] as const;
