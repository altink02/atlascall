import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { PrismaClient, type Organization } from "@prisma/client";

const prisma = new PrismaClient();

export type OrgOperableFields = Pick<Organization, "manualSuspend" | "status">;

/** Suspended / archived tenants cannot operate (login, API keys, dial, wallet). */
export function isOrgOperable(org: OrgOperableFields | null | undefined): boolean {
  if (!org) return true;
  if (org.manualSuspend) return false;
  return org.status !== "suspended" && org.status !== "archived";
}

export function orgSuspendedMessage(): string {
  return "Your organization has been suspended. Contact platform support.";
}

/**
 * Auth contexts (login, refresh, JWT/API key guard) → 401 ORG_SUSPENDED.
 */
export function assertOrgOperableAuth(org: OrgOperableFields | null | undefined): void {
  if (!isOrgOperable(org)) {
    throw new UnauthorizedException({
      code: "ORG_SUSPENDED",
      message: orgSuspendedMessage(),
    });
  }
}

/**
 * Business mutations (dial, wallet, user create) → 400 TENANT_SUSPENDED.
 */
export function assertOrgOperableMutation(org: OrgOperableFields | null | undefined): void {
  if (!isOrgOperable(org)) {
    throw new BadRequestException({
      code: "TENANT_SUSPENDED",
      message: "Customer is suspended; this action is blocked.",
    });
  }
}

/** Load org by id and assert operable for auth. No-op when orgId is null (platform users). */
export async function assertOrganizationOperableAuth(organizationId: string | null | undefined) {
  if (!organizationId) return null;
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true, manualSuspend: true, status: true },
  });
  if (!org) {
    throw new UnauthorizedException({
      code: "ORG_NOT_FOUND",
      message: "Organization not found",
    });
  }
  assertOrgOperableAuth(org);
  return org;
}

/** Load org by id and assert operable for mutations. */
export async function assertOrganizationOperableMutation(organizationId: string) {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      manualSuspend: true,
      status: true,
      billingMode: true,
      minBalanceCents: true,
      creditLimitCents: true,
      dailySpendLimitCents: true,
      monthlySpendLimitCents: true,
    },
  });
  if (!org) {
    throw new NotFoundException({ code: "ORG_NOT_FOUND", message: "Organization not found" });
  }
  assertOrgOperableMutation(org);
  return org;
}
