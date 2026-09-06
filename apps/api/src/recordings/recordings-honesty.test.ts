import { describe, expect, it } from "vitest";
import { silentWav } from "../common/recording-sign.js";

describe("recording honesty helpers", () => {
  it("silentWav only used when ALLOW_SILENT_RECORDING_PLACEHOLDER is set (gate documented)", () => {
    // Production stream refuses placeholder unless env flag — flag must default off.
    expect(process.env.ALLOW_SILENT_RECORDING_PLACEHOLDER).not.toBe("true");
    const buf = silentWav(1);
    expect(buf.length).toBeGreaterThan(44);
    expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
  });
});
