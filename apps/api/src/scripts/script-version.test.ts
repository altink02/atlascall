import { describe, expect, it } from "vitest";
import { formatScriptVersionLabel } from "./script-version-label.js";

describe("formatScriptVersionLabel", () => {
  it("snapshots name, version, and id", () => {
    expect(
      formatScriptVersionLabel({
        id: "scr_1",
        name: "FR Growth",
        version: "2.0",
        versionNum: 2,
      }),
    ).toBe("FR Growth @ 2.0 (scr_1)");
  });

  it("falls back to versionNum when version blank", () => {
    expect(
      formatScriptVersionLabel({
        id: "scr_2",
        name: "Demo",
        version: "  ",
        versionNum: 3,
      }),
    ).toBe("Demo @ 3 (scr_2)");
  });
});
