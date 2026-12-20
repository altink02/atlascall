import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Fail-closed matrix for the single outbound gate.
 *
 * Policy (docs/COMPLIANCE_FRANCE.md, D006/D010): unknown eligibility must never
 * dial. These tests assert every unknown/unhealthy path returns `ok: false`
 * rather than falling through to `preDialOk`.
 */
const { prismaMock } = vi.hoisted(() => {
  // Mocked query layer: return values are fixtures, not Prisma rows.
  const fn = () => vi.fn(async (..._args: unknown[]): Promise<unknown> => null);
  return {
    prismaMock: {
      organization: { findUnique: fn() },
      campaign: { findUnique: fn() },
      lead: { findUnique: fn() },
    },
  };
});

vi.mock("../common/prisma.js", () => ({ prisma: prismaMock }));

import { assertFailClosedPolicy } from "./fail-closed-policy.js";
import { PreDialGateService } from "./pre-dial-gate.service.js";

type ComplianceStub = {
  isSuppressed: ReturnType<typeof vi.fn>;
  checkEligibility: ReturnType<typeof vi.fn>;
};

function gate(): { gate: PreDialGateService; compliance: ComplianceStub } {
  const compliance: ComplianceStub = {
    isSuppressed: vi.fn(async () => false),
    checkEligibility: vi.fn(async () => ({ decision: "ELIGIBLE", reasons: [] })),
  };
  return { gate: new PreDialGateService(compliance as never), compliance };
}

const ORG = "org_1";

function orgRow(overrides: Record<string, unknown> = {}) {
  return {
    id: ORG,
    status: "active",
    manualSuspend: false,
    outboundEmergencyStop: false,
    outboundEmergencyStopReason: null,
    timezone: "Europe/Paris",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.organization.findUnique.mockResolvedValue(orgRow());
});

describe("pre-dial gate is fail-closed", () => {
  it("blocks when telephony is unhealthy, before touching the database", async () => {
    const { gate: service } = gate();
    const result = await service.evaluate({
      path: "campaign",
      organizationId: ORG,
      userRole: "AGENT",
      destination: "+33612345678",
      telephonyHealthy: false,
      leadId: "lead_1",
      campaignId: "camp_1",
    });

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.code).toBe("TELEPHONY_UNHEALTHY");
    expect(prismaMock.organization.findUnique).not.toHaveBeenCalled();
  });

  it("blocks when the organization no longer exists", async () => {
    prismaMock.organization.findUnique.mockResolvedValue(null);
    const { gate: service } = gate();

    const result = await service.evaluate({
      path: "free_test",
      organizationId: ORG,
      userRole: "TENANT_ADMIN",
      destination: "+33612345678",
      telephonyHealthy: true,
    });

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.code).toBe("ORG_SUSPENDED");
  });

  it.each([
    ["suspended", { status: "suspended" }],
    ["archived", { status: "archived" }],
    ["manual suspension", { manualSuspend: true }],
  ])("blocks for %s organizations", async (_label, overrides) => {
    prismaMock.organization.findUnique.mockResolvedValue(orgRow(overrides));
    const { gate: service } = gate();

    const result = await service.evaluate({
      path: "lead_manual",
      organizationId: ORG,
      userRole: "AGENT",
      destination: "+33612345678",
      telephonyHealthy: true,
    });

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.code).toBe("ORG_SUSPENDED");
  });

  it("blocks during an emergency stop and surfaces the operator's reason", async () => {
    prismaMock.organization.findUnique.mockResolvedValue(
      orgRow({ outboundEmergencyStop: true, outboundEmergencyStopReason: "CNIL incident" }),
    );
    const { gate: service } = gate();

    const result = await service.evaluate({
      path: "campaign",
      organizationId: ORG,
      userRole: "TENANT_ADMIN",
      destination: "+33612345678",
      telephonyHealthy: true,
      leadId: "lead_1",
      campaignId: "camp_1",
    });

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.code).toBe("EMERGENCY_STOP");
    expect(result.ok === false && result.message).toContain("CNIL incident");
  });

  it("normalizes French local numbers before the DNC lookup", async () => {
    const { gate: service, compliance } = gate();
    compliance.isSuppressed.mockResolvedValue(true);

    const result = await service.evaluate({
      path: "free_test",
      organizationId: ORG,
      userRole: "TENANT_ADMIN",
      destination: "06 12 34 56 78",
      telephonyHealthy: true,
    });

    expect(compliance.isSuppressed).toHaveBeenCalledWith(ORG, "+33612345678");
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.code).toBe("DNC_SUPPRESSED");
  });

  it("blocks when eligibility says BLOCKED and maps every reason", async () => {
    const { gate: service, compliance } = gate();
    compliance.checkEligibility.mockResolvedValue({
      decision: "BLOCKED",
      reasons: ["MISSING_REQUIRED_CONSENT", "ATTEMPT_LIMIT_REACHED"],
    });

    const result = await service.evaluate({
      path: "campaign",
      organizationId: ORG,
      userRole: "AGENT",
      destination: "+33612345678",
      telephonyHealthy: true,
      leadId: "lead_1",
      campaignId: "camp_1",
    });

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.codes).toEqual([
      "MISSING_REQUIRED_CONSENT",
      "ATTEMPT_LIMIT_REACHED",
    ]);
  });

  it("does not dial when the compliance store throws", async () => {
    const { gate: service, compliance } = gate();
    compliance.checkEligibility.mockRejectedValue(new Error("compliance store unavailable"));

    await expect(
      service.evaluate({
        path: "campaign",
        organizationId: ORG,
        userRole: "AGENT",
        destination: "+33612345678",
        telephonyHealthy: true,
        leadId: "lead_1",
        campaignId: "camp_1",
      }),
    ).rejects.toThrow(/compliance store unavailable/);
  });

  it("records an explicit warning when a free test dial skips consent checks", async () => {
    const { gate: service } = gate();
    const result = await service.evaluate({
      path: "free_test",
      organizationId: ORG,
      userRole: "TENANT_ADMIN",
      destination: "+33612345678",
      telephonyHealthy: true,
    });

    expect(result.ok).toBe(true);
    expect(result.ok === true && result.notes?.[0]).toMatch(/Consent and attempt limits were not evaluated/);
  });
});

describe("assertFailClosedPolicy", () => {
  it("accepts true and an unset value", () => {
    expect(() => assertFailClosedPolicy({ NODE_ENV: "production", COMPLIANCE_FAIL_CLOSED: "true" } as NodeJS.ProcessEnv)).not.toThrow();
    expect(() => assertFailClosedPolicy({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).not.toThrow();
  });

  it("refuses to start production with fail-closed disabled", () => {
    expect(() =>
      assertFailClosedPolicy({ NODE_ENV: "production", COMPLIANCE_FAIL_CLOSED: "false" } as NodeJS.ProcessEnv),
    ).toThrow(/always fail-closed/);
  });

  it("allows false outside production (local experiments) but rejects junk values", () => {
    expect(() =>
      assertFailClosedPolicy({ NODE_ENV: "development", COMPLIANCE_FAIL_CLOSED: "false" } as NodeJS.ProcessEnv),
    ).not.toThrow();
    expect(() =>
      assertFailClosedPolicy({ NODE_ENV: "development", COMPLIANCE_FAIL_CLOSED: "maybe" } as NodeJS.ProcessEnv),
    ).toThrow(/must be "true" or "false"/);
  });
});
