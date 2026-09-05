import { describe, expect, it } from "vitest";
import { SOCIAL_PROFILES } from "@/lib/social-profiles";

describe("social profiles", () => {
  it("exposes LinkedIn and X https URLs for the marketing footer", () => {
    expect(SOCIAL_PROFILES.map((p) => p.id)).toEqual(["linkedin", "x"]);
    for (const profile of SOCIAL_PROFILES) {
      expect(profile.href.startsWith("https://")).toBe(true);
      expect(profile.label.length).toBeGreaterThan(0);
    }
  });
});
