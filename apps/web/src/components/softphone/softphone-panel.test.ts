import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isRealModeBlocked } from "@/lib/telephony/sip-client";

const here = dirname(fileURLToPath(import.meta.url));

describe("SoftphonePanel real-mode block", () => {
  it("blocks real mode when SIP is unconfigured, unauthorized, or malformed", () => {
    expect(isRealModeBlocked("real", { status: "ok", config: { configured: false } })).toBe(true);
    expect(isRealModeBlocked("real", { status: "unauthorized", config: null })).toBe(true);
    expect(isRealModeBlocked("real", { status: "malformed", config: null })).toBe(true);
    expect(isRealModeBlocked("demo", { status: "ok", config: { configured: false } })).toBe(false);
  });

  it("renders a blocked state and never falls back to simulation in real mode", () => {
    const src = readFileSync(join(here, "softphone-panel.tsx"), "utf8");
    expect(src).toContain('data-testid="softphone-blocked"');
    expect(src).toContain("realModeBlocked");
    expect(src).toContain("allowSoftphoneSimulation(authMode)");
    expect(src).not.toContain("📞");
    expect(src).toContain("onDialIntent");
    expect(src).toContain("numberEditable");
    expect(src).toContain("if (allowSimulation) {\n          simulateCall()");
    expect(src).toContain("failClosed");
  });
});
