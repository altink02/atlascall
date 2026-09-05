import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("ManualDialPad", () => {
  it("ships a telephone keypad with display and call CTA", () => {
    const src = readFileSync(join(here, "manual-dial-pad.tsx"), "utf8");
    expect(src).toContain("KEYS");
    expect(src).toContain('digit: "1"');
    expect(src).toContain('digit: "*"');
    expect(src).toContain('digit: "#"');
    expect(src).toContain("letters: \"ABC\"");
    expect(src).toContain("onDial");
    expect(src).toContain("backspace");
    expect(src).not.toContain("📞");
  });
});
