import { describe, expect, it } from "vitest";
import { reclaimExpiredHopperLeases } from "./hopper-reclaim.js";

describe("reclaimExpiredHopperLeases", () => {
  it("exports a callable reclaim function", () => {
    expect(typeof reclaimExpiredHopperLeases).toBe("function");
  });
});
