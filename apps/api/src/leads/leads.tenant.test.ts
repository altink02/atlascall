import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Tenant-isolation regression tests for the lead service.
 *
 * Every service now reaches the database through `common/prisma.ts`, so a single
 * mock covers the query layer and these tests can assert the *filters* the
 * service sends — the actual isolation boundary — instead of trusting that the
 * controller supplied the right org id.
 */
const { prismaMock } = vi.hoisted(() => {
  const model = () => ({
    findMany: vi.fn(async () => []),
    findUnique: vi.fn(async () => null),
    create: vi.fn(async (args: unknown) => args),
    update: vi.fn(async (args: unknown) => args),
    updateMany: vi.fn(async () => ({ count: 0 })),
    count: vi.fn(async () => 0),
  });
  return {
    prismaMock: {
      lead: model(),
      leadNote: model(),
      call: model(),
      callback: model(),
      sale: model(),
      auditLog: model(),
      user: model(),
      leadImportJob: model(),
    },
  };
});

vi.mock("../common/prisma.js", () => ({ prisma: prismaMock }));

import { ForbiddenException, NotFoundException, BadRequestException } from "@nestjs/common";
import { LeadsService } from "./leads.service.js";

const ORG_A = "org_a";
const ORG_B = "org_b";

function service() {
  return new LeadsService({ processImport: vi.fn(), validateImport: vi.fn(), getJobStatus: vi.fn() } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const model of Object.values(prismaMock)) {
    for (const fn of Object.values(model)) {
      (fn as ReturnType<typeof vi.fn>).mockReset();
    }
  }
  prismaMock.lead.findMany.mockResolvedValue([]);
  prismaMock.lead.updateMany.mockResolvedValue({ count: 0 });
  prismaMock.user.findUnique.mockResolvedValue({ email: "agent@example.test" });
  prismaMock.auditLog.create.mockResolvedValue({});
});

describe("lead reads are scoped to the caller's organization", () => {
  it("adds the tenant filter for tenant roles", async () => {
    await service().list("user_1", ORG_A, "TENANT_ADMIN", {});

    const where = (prismaMock.lead.findMany.mock.calls[0] as unknown[])[0] as {
      where: { organizationId?: string; deletedAt: null };
    };
    expect(where.where.organizationId).toBe(ORG_A);
    expect(where.where.deletedAt).toBeNull();
  });

  it("rejects tenant roles without an organization instead of querying everything", async () => {
    await expect(service().list("user_1", null, "AGENT", {})).rejects.toBeInstanceOf(ForbiddenException);
    expect(prismaMock.lead.findMany).not.toHaveBeenCalled();
  });

  it("lets the platform super admin read across tenants", async () => {
    await service().list("admin", null, "PLATFORM_SUPER_ADMIN", {});
    const where = (prismaMock.lead.findMany.mock.calls[0] as unknown[])[0] as {
      where: { organizationId?: string };
    };
    expect(where.where.organizationId).toBeUndefined();
  });

  it("refuses to read another tenant's lead by id", async () => {
    prismaMock.lead.findUnique.mockResolvedValue({
      id: "lead_b",
      organizationId: ORG_B,
      deletedAt: null,
      tags: [],
    });

    await expect(service().get("lead_b", "user_a", ORG_A, "TENANT_ADMIN")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("refuses to update another tenant's lead", async () => {
    prismaMock.lead.findUnique.mockResolvedValue({
      id: "lead_b",
      organizationId: ORG_B,
      deletedAt: null,
      tags: [],
      phoneNormalized: "+33600000000",
      emailNormalized: null,
    });

    await expect(
      service().update("lead_b", "user_a", ORG_A, "TENANT_ADMIN", { firstName: "Hijack" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prismaMock.lead.update).not.toHaveBeenCalled();
  });
});

describe("bulk actions", () => {
  it("rejects unknown actions instead of reporting a no-op success", async () => {
    prismaMock.lead.findMany.mockResolvedValue([{ id: "lead_a", organizationId: ORG_A, tags: [] }]);

    await expect(
      service().bulkAction("user_1", ORG_A, "TENANT_ADMIN", { action: "assign", leadIds: ["lead_a"] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prismaMock.lead.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.lead.update).not.toHaveBeenCalled();
  });

  it("rejects an empty or oversized id list", async () => {
    await expect(
      service().bulkAction("user_1", ORG_A, "TENANT_ADMIN", { action: "delete", leadIds: [] }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const tooMany = Array.from({ length: 1001 }, (_, i) => `lead_${i}`);
    await expect(
      service().bulkAction("user_1", ORG_A, "TENANT_ADMIN", { action: "delete", leadIds: tooMany }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prismaMock.lead.findMany).not.toHaveBeenCalled();
  });

  it("requires tags for the tag action", async () => {
    await expect(
      service().bulkAction("user_1", ORG_A, "TENANT_ADMIN", { action: "tag", leadIds: ["lead_a"] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("only deletes leads the caller owns and audits the change", async () => {
    prismaMock.lead.findMany.mockResolvedValue([
      { id: "lead_a1", organizationId: ORG_A, tags: [] },
    ]);

    const result = await service().bulkAction("user_1", ORG_A, "TENANT_ADMIN", {
      action: "delete",
      leadIds: ["lead_a1", "lead_b1"],
    });

    const lookup = (prismaMock.lead.findMany.mock.calls[0] as unknown[])[0] as {
      where: { organizationId: string; id: { in: string[] } };
    };
    expect(lookup.where.organizationId).toBe(ORG_A);
    expect(lookup.where.id.in).toEqual(["lead_a1", "lead_b1"]);

    const deletion = (prismaMock.lead.updateMany.mock.calls[0] as unknown[])[0] as {
      where: { id: { in: string[] }; organizationId: string };
    };
    // Only the id that came back as owned by this tenant is deleted.
    expect(deletion.where.id.in).toEqual(["lead_a1"]);
    expect(deletion.where.organizationId).toBe(ORG_A);

    expect(result).toEqual({ affected: 1, action: "delete" });
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(1);
    const audit = (prismaMock.auditLog.create.mock.calls[0] as unknown[])[0] as {
      data: { action: string; details: { count: number } };
    };
    expect(audit.data.action).toBe("LEAD_BULK_DELETED");
    expect(audit.data.details.count).toBe(1);
  });

  it("merges tags without dropping existing ones", async () => {
    prismaMock.lead.findMany.mockResolvedValue([
      { id: "lead_a1", organizationId: ORG_A, tags: ["vip", "paris"] },
    ]);

    const result = await service().bulkAction("user_1", ORG_A, "TENANT_ADMIN", {
      action: "tag",
      leadIds: ["lead_a1"],
      tags: ["paris", "followup"],
    });

    const update = (prismaMock.lead.update.mock.calls[0] as unknown[])[0] as {
      where: { id: string };
      data: { tags: string[] };
    };
    expect(update.where.id).toBe("lead_a1");
    expect(update.data.tags).toEqual(["vip", "paris", "followup"]);
    expect(result).toEqual({ affected: 1, action: "tag" });
  });

  it("reports not-found when none of the ids belong to the caller", async () => {
    prismaMock.lead.findMany.mockResolvedValue([]);

    await expect(
      service().bulkAction("user_1", ORG_A, "TENANT_ADMIN", {
        action: "delete",
        leadIds: ["lead_b1"],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prismaMock.lead.updateMany).not.toHaveBeenCalled();
  });
});
