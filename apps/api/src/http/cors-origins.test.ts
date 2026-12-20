import { describe, expect, it } from "vitest";
import { isOriginAllowed, resolveCorsOrigins } from "./cors-origins.js";

describe("resolveCorsOrigins", () => {
  it("reads APP_URL and adds the apex/www twin", () => {
    const origins = resolveCorsOrigins({
      APP_URL: "https://www.atlascall.example/",
      NODE_ENV: "production",
    } as NodeJS.ProcessEnv);
    expect(origins).toEqual([
      "https://www.atlascall.example",
      "https://atlascall.example",
    ]);
  });

  it("accepts comma-separated values and CORS_ORIGINS extras", () => {
    const origins = resolveCorsOrigins({
      APP_URL: "https://app.example,https://app.example:8443",
      CORS_ORIGINS: "https://preview-123.vercel.app",
      NODE_ENV: "production",
    } as NodeJS.ProcessEnv);
    expect(origins).toContain("https://app.example");
    expect(origins).toContain("https://preview-123.vercel.app");
    expect(origins).toContain("https://app.example:8443");
  });

  it("does not require a code change to deploy on a new domain", () => {
    const origins = resolveCorsOrigins({
      APP_URL: "https://tenant-portal.example.org",
      NODE_ENV: "production",
    } as NodeJS.ProcessEnv);
    expect(origins).toContain("https://tenant-portal.example.org");
    // No leftover hard-coded production hosts.
    expect(origins.some((o) => o.includes("vercel.app"))).toBe(false);
  });

  it("ignores malformed values", () => {
    const origins = resolveCorsOrigins({
      APP_URL: "not-a-url",
      CORS_ORIGINS: "   , ",
      NODE_ENV: "production",
    } as NodeJS.ProcessEnv);
    expect(origins).toEqual([]);
  });

  it("adds localhost origins only outside production", () => {
    expect(
      resolveCorsOrigins({ NODE_ENV: "production" } as NodeJS.ProcessEnv).some((o) =>
        o.includes("localhost"),
      ),
    ).toBe(false);
    expect(
      resolveCorsOrigins({ NODE_ENV: "development" } as NodeJS.ProcessEnv),
    ).toContain("http://localhost:3000");
  });
});

describe("isOriginAllowed", () => {
  it("allows requests without an Origin header and exact matches only", () => {
    const allowed = ["https://app.example"];
    expect(isOriginAllowed(undefined, allowed)).toBe(true);
    expect(isOriginAllowed("https://app.example", allowed)).toBe(true);
    expect(isOriginAllowed("https://app.example/", allowed)).toBe(true);
    expect(isOriginAllowed("https://evil.example", allowed)).toBe(false);
    expect(isOriginAllowed("https://app.example.evil.test", allowed)).toBe(false);
  });
});
