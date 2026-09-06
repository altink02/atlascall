import type { RoleCode } from "@atlascall/rbac";

/** Demo workspace persona — NOT the logged-in user when role-switching in demo mode. */
export function demoPersonaForRole(role: RoleCode): { name: string; initials: string } {
  switch (role) {
    case "AGENT":
      return { name: "Demo Agent", initials: "DA" };
    case "SUPERVISOR":
      return { name: "Luc Supervisor", initials: "LS" };
    case "TENANT_ADMIN":
      return { name: "Marie Admin", initials: "MA" };
    case "PLATFORM_SUPER_ADMIN":
      return { name: "Platform Admin", initials: "PA" };
    case "VIEWER":
      return { name: "Demo Viewer", initials: "DV" };
  }
}
