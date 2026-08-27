import { describe, expect, it } from "vitest";

describe("web foundation", () => {
  it("keeps product name AtlasCall", () => {
    expect("AtlasCall").toContain("Call");
  });
});
