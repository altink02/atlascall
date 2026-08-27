/** Shared domain identifiers and API DTOs (expand per phase). */

export type RoleCode =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "MANAGER"
  | "SUPERVISOR"
  | "AGENT"
  | "ANALYST"
  | "COMPLIANCE_MANAGER"
  | "TECHNICIAN";

export type HealthStatus = "healthy" | "degraded" | "unhealthy" | "unknown";

export type ComponentHealth = {
  name: string;
  status: HealthStatus;
  detail?: string;
  checkedAt: string;
};

export type SystemHealthResponse = {
  status: HealthStatus;
  version: string;
  components: ComponentHealth[];
  checkedAt: string;
};

export type CampaignState =
  | "draft"
  | "testing"
  | "ready"
  | "running"
  | "paused"
  | "stopped"
  | "completed"
  | "archived";

export type DialMode = "manual" | "preview" | "progressive" | "predictive";

export type PlanCode = "starter" | "growth" | "scale" | "enterprise";

export type OrganizationSummary = {
  id: string;
  name: string;
  slug: string;
  planCode: PlanCode;
  country: string;
};
