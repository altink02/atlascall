import { describe, expect, it } from "vitest";
import { appHref, detectBasePathFromPathname } from "./app-base-path.js";

describe("appHref", () => {
  it("prefixes demo and production bases", () => {
    expect(appHref("/app", "/leads")).toBe("/app/leads");
    expect(appHref("/demo/app", "/leads")).toBe("/demo/app/leads");
    expect(appHref("/demo/app", "/app/settings")).toBe("/demo/app/settings");
  });

  it("detects base from pathname", () => {
    expect(detectBasePathFromPathname("/demo/app/leads")).toBe("/demo/app");
    expect(detectBasePathFromPathname("/app/leads")).toBe("/app");
  });
});
