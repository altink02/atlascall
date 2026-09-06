import { describe, expect, it } from "vitest";
import { CreateProductSchema, CreateSaleSchema, UpdateSaleSchema } from "./dto/sales.dto.js";

describe("sales dto", () => {
  it("accepts product create", () => {
    const r = CreateProductSchema.safeParse({
      sku: "PLAN-GROWTH",
      name: "Growth Plan",
      priceCents: 23880,
      commissionPct: 15,
    });
    expect(r.success).toBe(true);
  });

  it("requires leadId for sale", () => {
    const r = CreateSaleSchema.safeParse({ amountCents: 1000 });
    expect(r.success).toBe(false);
  });

  it("accepts stage-only sale update", () => {
    const r = UpdateSaleSchema.safeParse({ stage: "proposal" });
    expect(r.success).toBe(true);
  });
});
