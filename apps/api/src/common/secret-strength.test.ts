import { afterEach, describe, expect, it } from "vitest";
import { findSecretProblem, secretProblemMessage } from "./secret-strength.js";

describe("findSecretProblem", () => {
  it("accepts a high-entropy secret of adequate length", () => {
    expect(findSecretProblem("b3f1c0d9a7e54f2681aa9cbb7f0d4e51")).toBeNull();
    expect(findSecretProblem("correct horse battery staple encre bleue")).toBeNull();
  });

  it("rejects empty, short and placeholder values", () => {
    expect(findSecretProblem("")).toBe("empty");
    expect(findSecretProblem(undefined)).toBe("empty");
    expect(findSecretProblem("short-secret")).toBe("too_short");
    // The value that was committed in apps/api/.env.production.
    expect(findSecretProblem("atlascall-prod-secret-key-32chars")).toBe("known_placeholder");
    expect(findSecretProblem("dev-secret-change-in-production")).toBe("known_placeholder");
    expect(findSecretProblem("dev-only-pepper-change-me-32chars!!")).toBe("known_placeholder");
  });

  it("rejects zero-entropy strings even when long enough", () => {
    expect(findSecretProblem("a".repeat(40))).toBe("low_entropy");
    expect(findSecretProblem("ab".repeat(20))).toBe("low_entropy");
  });

  it("honours a custom minimum length", () => {
    expect(findSecretProblem("abcdef012345", { minLength: 8 })).toBeNull();
    expect(findSecretProblem("abc", { minLength: 8 })).toBe("too_short");
  });
});

describe("secretProblemMessage", () => {
  it("explains exactly why a template secret is refused", () => {
    expect(secretProblemMessage("SESSION_SECRET", "atlascall-prod-secret-key-32chars")).toMatch(
      /placeholder value/,
    );
    expect(secretProblemMessage("SESSION_SECRET", "x".repeat(40))).toMatch(/not random enough/);
    expect(secretProblemMessage("SESSION_SECRET", "")).toMatch(/must be set/);
    expect(secretProblemMessage("SESSION_SECRET", "abc")).toMatch(/at least 32/);
    expect(secretProblemMessage("SESSION_SECRET", "b3f1c0d9a7e54f2681aa9cbb7f0d4e51")).toBeNull();
  });
});

describe("production secret enforcement", () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it("refuses to sign tokens with the committed template secret in production", async () => {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "atlascall-prod-secret-key-32chars";
    const { getJwtSecret } = await import("../auth/jwt-config.js");
    expect(() => getJwtSecret()).toThrow(/placeholder value/);
  });

  it("signs tokens with a genuinely random production secret", async () => {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "9f1d2c3b4a5e60718293a4b5c6d7e8f9";
    const { getJwtSecret } = await import("../auth/jwt-config.js");
    expect(getJwtSecret()).toBe("9f1d2c3b4a5e60718293a4b5c6d7e8f9");
  });

  it("refuses the committed template secret as an integration pepper in production", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.INTEGRATION_SECRETS_PEPPER;
    process.env.SESSION_SECRET = "atlascall-prod-secret-key-32chars";
    const { requireIntegrationPepper } = await import("../integrations/secret-crypto.js");
    expect(() => requireIntegrationPepper()).toThrow(/placeholder value/);
  });
});
