import { beforeEach, describe, expect, it } from "vitest";
import { NumbersService } from "./numbers.service.js";
import { DEMO_ORG_ID, DEMO_PAID_NUMBER_ID } from "@atlascall/numbers";

describe("NumbersService", () => {
  let svc: NumbersService;

  beforeEach(() => {
    process.env.ALLOW_DEMO_NUMBERS = "true";
    process.env.NODE_ENV = "test";
    // Minimal IntegrationsService stand-in — mock disabled unless enabled via store defaults.
    const integrations = {
      list: () => [
        {
          id: "numbers.mock",
          definitionId: "numbers.mock",
          category: "numbers",
          enabled: true,
          status: "ready_mock",
          settings: {},
          secretsConfigured: [],
          updatedAt: new Date().toISOString(),
        },
        {
          id: "numbers.telnyx",
          definitionId: "numbers.telnyx",
          category: "numbers",
          enabled: false,
          status: "disabled",
          settings: {},
          secretsConfigured: [],
          updatedAt: new Date().toISOString(),
        },
      ],
    } as unknown as import("../integrations/integrations.service.js").IntegrationsService;
    svc = new NumbersService(integrations);
  });

  it("returns catalog with demo paid number", async () => {
    const result = await svc.catalog("FR");
    expect(result.health.ok).toBe(true);
    expect(result.numbers.some((n) => n.e164 === "+33184990042")).toBe(true);
    expect(result.readiness.length).toBeGreaterThan(0);
  });

  it("lists assigned numbers for demo org", async () => {
    const { numbers } = await svc.assigned(DEMO_ORG_ID);
    expect(numbers.some((n) => n.id === DEMO_PAID_NUMBER_ID)).toBe(true);
  });

  it("purchases available number", async () => {
    const catalog = await svc.catalog("FR");
    const available = catalog.numbers.find((n) => n.status === "available");
    expect(available).toBeDefined();
    const { did } = await svc.purchase(available!.id, DEMO_ORG_ID);
    expect(did.status).toBe("assigned");
    expect(did.organizationId).toBe(DEMO_ORG_ID);
  });

  it("reports provider readiness including mock", () => {
    const items = svc.providerReadiness();
    expect(items.some((p) => p.id === "numbers.mock")).toBe(true);
    expect(items.some((p) => p.id === "numbers.telnyx")).toBe(true);
  });
});
