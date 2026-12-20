import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Cross-service tenant isolation regression tests.
 *
 * `assertTenantAccess` is application level only (no row-level security), so the
 * filters each service sends are the isolation boundary. These tests assert
 * those filters for calls and campaigns — the two services where a missing
 * `organizationId` would expose another tenant's call recordings or campaign
 * configuration.
 *
 * Prisma is mocked (the sandbox has no Postgres); this verifies the queries the
 * services issue.
 */
const { prismaMock } = vi.hoisted(() => {
  const model = () => ({
    findMany: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    create: vi.fn(),
  });
  return {
    prismaMock: {
      call: model(),
      campaign: model(),
      campaignAgent: model(),
      lead: model(),
      organization: model(),
      user: model(),
      auditLog: model(),
      callEvent: model(),
    },
  };
});

vi.mock("../common/prisma.js", () => ({ prisma: prismaMock }));

import { ForbiddenException } from "@nestjs/common";
import { CallsService } from "../calls/calls.service.js";
import { CampaignsService } from "../campaigns/campaigns.service.js";

const ORG_A = "org_a";
const ORG_B = "org_b";

function calls() {
  return new CallsService({} as never, {} as never);
}

function campaigns() {
  return new CampaignsService({} as never, {} as never);
}

function callRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "call_1",
    organizationId: ORG_A,
    agentId: "agent_1",
    direction: "outbound",
    status: "completed",
    provider: "twilio",
    fromNumber: "+33111111111",
    toNumber: "+33222222222",
    startedAt: new Date("2026-12-01T10:00:00.000Z"),
    answeredAt: null,
    endedAt: null,
    durationSec: 0,
    billableSec: 0,
    costCents: 0,
    recordingUrl: null,
    disposition: null,
    notes: null,
    leadId: null,
    campaignId: null,
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    events: [],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.call.findMany.mockResolvedValue([]);
  prismaMock.call.count.mockResolvedValue(0);
  prismaMock.call.findUnique.mockResolvedValue(null);
  prismaMock.campaign.findMany.mockResolvedValue([]);
  prismaMock.campaign.findUnique.mockResolvedValue(null);
  prismaMock.user.findUnique.mockResolvedValue({ email: "agent@example.test" });
});

describe("calls tenant isolation", () => {
  it("filters tenant call lists by the caller's organization", async () => {
    await calls().list("user_1", ORG_A, "SUPERVISOR", {});

    const args = (prismaMock.call.findMany.mock.calls[0] as unknown[])[0] as {
      where: { organizationId?: string; agentId?: string };
    };
    expect(args.where.organizationId).toBe(ORG_A);
    // Supervisors see the whole tenant, not just their own calls.
    expect(args.where.agentId).toBeUndefined();
  });

  it("restricts plain agents to their own calls", async () => {
    await calls().list("user_1", ORG_A, "AGENT", {});

    const args = (prismaMock.call.findMany.mock.calls[0] as unknown[])[0] as {
      where: { organizationId?: string; agentId?: string };
    };
    expect(args.where).toMatchObject({ organizationId: ORG_A, agentId: "user_1" });
  });

  it("refuses tenant roles without an organization", async () => {
    await expect(calls().list("user_1", null, "AGENT", {})).rejects.toBeInstanceOf(ForbiddenException);
    expect(prismaMock.call.findMany).not.toHaveBeenCalled();
  });

  it("only filters by orgId for the platform super admin", async () => {
    await calls().list("admin", null, "PLATFORM_SUPER_ADMIN", { orgId: ORG_B });

    const args = (prismaMock.call.findMany.mock.calls[0] as unknown[])[0] as {
      where: { organizationId?: string };
    };
    expect(args.where.organizationId).toBe(ORG_B);
  });

  it("refuses to read another tenant's call by id", async () => {
    prismaMock.call.findUnique.mockResolvedValue(callRow({ organizationId: ORG_B }));

    await expect(calls().get("call_1", "user_a", ORG_A, "TENANT_ADMIN")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("refuses an agent reading a colleague's call", async () => {
    prismaMock.call.findUnique.mockResolvedValue(callRow({ agentId: "agent_2" }));

    await expect(calls().get("call_1", "agent_1", ORG_A, "AGENT")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe("campaign tenant isolation", () => {
  it("scopes campaign lists to the tenant", async () => {
    await campaigns().list(ORG_A, "TENANT_ADMIN", {});

    const args = (prismaMock.campaign.findMany.mock.calls[0] as unknown[])[0] as {
      where: { organizationId?: string };
    };
    expect(args.where.organizationId).toBe(ORG_A);
  });

  it("refuses to read another tenant's campaign", async () => {
    prismaMock.campaign.findUnique.mockResolvedValue({
      id: "camp_b",
      organizationId: ORG_B,
      state: "draft",
    });

    await expect(campaigns().get("camp_b", ORG_A, "TENANT_ADMIN")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("refuses to update another tenant's campaign", async () => {
    prismaMock.campaign.findUnique.mockResolvedValue({
      id: "camp_b",
      organizationId: ORG_B,
      state: "draft",
    });

    await expect(
      campaigns().update("camp_b", ORG_A, "TENANT_ADMIN", { name: "Hijacked" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prismaMock.campaign.update).not.toHaveBeenCalled();
  });
});
