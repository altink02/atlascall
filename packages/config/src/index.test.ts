import { describe, expect, it } from "vitest";
import { parseEnv } from "../src/index.js";

describe("parseEnv", () => {
  it("defaults to unconfigured telephony/numbers and fail-closed compliance", () => {
    const env = parseEnv({
      SESSION_SECRET: "x".repeat(32),
    });
    expect(env.TELEPHONY_PROVIDER).toBe("unconfigured");
    expect(env.NUMBER_PROVIDER).toBe("unconfigured");
    expect(env.COMPLIANCE_FAIL_CLOSED).toBe(true);
    expect(env.ALLOW_DEMO_NUMBERS).toBe(false);
    expect(env.APP_NAME).toBe("AtlasCall");
  });

  it("rejects short session secrets when provided", () => {
    expect(() => parseEnv({ SESSION_SECRET: "too-short" })).toThrow();
  });
});
