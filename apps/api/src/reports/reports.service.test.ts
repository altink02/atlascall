import { describe, expect, it } from "vitest";

/** Pure helpers mirrored from reports date handling for unit coverage. */
function inclusiveEnd(to: string): Date {
  const end = new Date(to);
  if (to.length <= 10) end.setHours(23, 59, 59, 999);
  return end;
}

describe("reports date window", () => {
  it("makes date-only end inclusive of the day", () => {
    const end = inclusiveEnd("2026-09-06");
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
  });
});
