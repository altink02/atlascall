import { describe, expect, it } from "vitest";
import type { SystemHealthResponse } from "./index.js";

describe("@atlascall/types", () => {
  it("accepts a system health shape", () => {
    const payload: SystemHealthResponse = {
      status: "healthy",
      version: "0.1.0",
      checkedAt: new Date().toISOString(),
      components: [
        {
          name: "api",
          status: "healthy",
          checkedAt: new Date().toISOString(),
        },
      ],
    };
    expect(payload.components).toHaveLength(1);
  });
});
