import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEFAULT_FLAGS: Array<{ key: string; description: string; enabled: boolean }> = [
  { key: "api_keys", description: "Allow tenants to create API keys", enabled: true },
  { key: "webhooks", description: "Allow tenants to manage webhooks", enabled: true },
  { key: "bulk_lead_import", description: "Allow CSV lead import", enabled: true },
  { key: "sales_crm", description: "Enable sales CRM (deals + products)", enabled: true },
  { key: "resellers", description: "Enable reseller org hierarchy", enabled: true },
];

@Injectable()
export class FeatureFlagsService {
  async ensureDefaults() {
    // One-time upgrade: sales CRM API shipped — enable pre-API default-off rows
    await prisma.featureFlag.updateMany({
      where: {
        key: "sales_crm",
        description: { contains: "when API exists" },
      },
      data: {
        enabled: true,
        description: "Enable sales CRM (deals + products)",
      },
    });
    for (const f of DEFAULT_FLAGS) {
      await prisma.featureFlag.upsert({
        where: { key: f.key },
        create: f,
        update: { description: f.description },
      });
    }
  }

  async list() {
    await this.ensureDefaults();
    return prisma.featureFlag.findMany({
      orderBy: { key: "asc" },
      include: { orgOverrides: true },
    });
  }

  async setGlobal(key: string, enabled: boolean) {
    await this.ensureDefaults();
    const row = await prisma.featureFlag.findUnique({ where: { key } });
    if (!row) throw new NotFoundException({ code: "NOT_FOUND", message: `Flag ${key} not found` });
    return prisma.featureFlag.update({ where: { key }, data: { enabled } });
  }

  async setOrgOverride(key: string, organizationId: string, enabled: boolean | null) {
    await this.ensureDefaults();
    const flag = await prisma.featureFlag.findUnique({ where: { key } });
    if (!flag) throw new NotFoundException({ code: "NOT_FOUND", message: `Flag ${key} not found` });
    if (!organizationId) {
      throw new BadRequestException({ code: "NO_ORG", message: "organizationId required" });
    }
    if (enabled === null) {
      await prisma.featureFlagOrgOverride.deleteMany({
        where: { flagId: flag.id, organizationId },
      });
      return { key, organizationId, enabled: null, cleared: true };
    }
    return prisma.featureFlagOrgOverride.upsert({
      where: { flagId_organizationId: { flagId: flag.id, organizationId } },
      create: { flagId: flag.id, organizationId, enabled },
      update: { enabled },
    });
  }

  /** Org override wins; otherwise global flag. Missing flag = false. */
  async isEnabled(key: string, organizationId?: string | null): Promise<boolean> {
    await this.ensureDefaults();
    const flag = await prisma.featureFlag.findUnique({
      where: { key },
      include: {
        orgOverrides: organizationId
          ? { where: { organizationId }, take: 1 }
          : false,
      },
    });
    if (!flag) return false;
    if (organizationId && Array.isArray(flag.orgOverrides) && flag.orgOverrides[0]) {
      return flag.orgOverrides[0].enabled;
    }
    return flag.enabled;
  }

  async assertEnabled(key: string, organizationId?: string | null) {
    const on = await this.isEnabled(key, organizationId);
    if (!on) {
      throw new BadRequestException({
        code: "FEATURE_DISABLED",
        message: `Feature "${key}" is disabled for this organization.`,
      });
    }
  }
}
