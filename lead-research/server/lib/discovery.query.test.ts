import { describe, expect, it } from "vitest";
import { parsePeopleSearchQuery } from "./discovery.js";

describe("parsePeopleSearchQuery", () => {
  it("extracts postal, city tokens, and property type", () => {
    const p = parsePeopleSearchQuery("maisons Villeurbanne 69100");
    expect(p.postalCodes).toEqual(["69100"]);
    expect(p.propertyTypes).toContain("maison");
    expect(p.tokens).toContain("villeurbanne");
  });

  it("handles empty query", () => {
    const p = parsePeopleSearchQuery("  ");
    expect(p.raw).toBe("");
    expect(p.tokens).toEqual([]);
  });
});
