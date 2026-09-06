import { describe, expect, it } from "vitest";
import {
  campaignPreflightBlocked,
  campaignPreflightOk,
} from "./campaign-preflight.js";

describe("campaign-preflight result helpers", () => {
  it("marks BLOCKED when codes present", () => {
    const result = campaignPreflightBlocked(
      ["SCRIPT_MISSING", "LEADS_MISSING"],
      ["Script not assigned", "No leads in campaign hopper"],
      [
        { id: "script", code: "SCRIPT_MISSING", label: "Script assigned", pass: false },
        { id: "leads", code: "LEADS_MISSING", label: "Leads in hopper", pass: false },
      ],
    );
    expect(result.ok).toBe(false);
    expect(result.decision).toBe("BLOCKED");
    expect(result.codes).toEqual(["SCRIPT_MISSING", "LEADS_MISSING"]);
  });

  it("marks ALLOWED with empty codes", () => {
    const result = campaignPreflightOk([
      { id: "script", code: "OK", label: "Script assigned", pass: true },
    ]);
    expect(result.ok).toBe(true);
    expect(result.decision).toBe("ALLOWED");
    expect(result.codes).toEqual([]);
  });
});
