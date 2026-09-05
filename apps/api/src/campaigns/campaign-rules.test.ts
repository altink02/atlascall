import { describe, expect, it } from "vitest";
import { isWorkingDay, normalizeWeekdayToken, withinCallingHours } from "./campaign-rules.js";

describe("campaign-rules", () => {
  it("normalizes weekday tokens", () => {
    expect(normalizeWeekdayToken("Mon")).toBe("mon");
    expect(normalizeWeekdayToken("monday")).toBe("mon");
  });

  it("matches working days case-insensitively", () => {
    // Fixed Tuesday 2026-09-08 in Paris
    const tue = new Date("2026-09-08T12:00:00+02:00");
    expect(isWorkingDay(["mon", "tue", "wed"], tue)).toBe(true);
    expect(isWorkingDay(["mon", "wed"], tue)).toBe(false);
  });

  it("checks calling hours window", () => {
    const noon = new Date("2026-09-08T12:00:00+02:00");
    expect(withinCallingHours("09:00", "18:00", noon)).toBe(true);
    expect(withinCallingHours("14:00", "18:00", noon)).toBe(false);
  });
});
