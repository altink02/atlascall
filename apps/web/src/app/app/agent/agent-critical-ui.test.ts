import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AGENT_CRITICAL_UI } from "@/lib/telephony/sip-client";
import { AGENT_BOTTOM_NAV } from "@/lib/nav/app-nav";

const here = dirname(fileURLToPath(import.meta.url));

describe("AGENT-critical UI contracts", () => {
  it("keeps agent desktop regions wired with stable test ids", () => {
    const src = readFileSync(join(here, "agent-client.tsx"), "utf8");
    for (const id of [
      AGENT_CRITICAL_UI.workspace,
      AGENT_CRITICAL_UI.callStatus,
      AGENT_CRITICAL_UI.lead,
      AGENT_CRITICAL_UI.script,
      AGENT_CRITICAL_UI.disposition,
    ]) {
      expect(src).toContain(`data-testid={AGENT_CRITICAL_UI.`);
    }
    expect(src).toContain("AGENT_CRITICAL_UI.workspace");
    expect(src).toContain("AGENT_CRITICAL_UI.callStatus");
    expect(src).toContain("AGENT_CRITICAL_UI.lead");
    expect(src).toContain("AGENT_CRITICAL_UI.script");
    expect(src).toContain("AGENT_CRITICAL_UI.disposition");
    expect(src).toContain("AGENT_CRITICAL_UI.manualDial");
    expect(src).toContain("dialRail");
    expect(src).toContain("ManualDialPad");
    expect(src).toContain("stilolapsBrand");
    expect(src).toContain("IconMicOff");
    expect(src).toContain("/api/proxy/dialer/manual-dial");
    expect(src).toContain("showIdleDial");
    expect(src).toContain("sipResult={sipResult}");
    expect(src).toContain("sipBlocked");
    expect(src).not.toContain('window.setTimeout(() => setCallState("connected"), 2000)');
  });

  it("keeps AGENT bottom nav in the shell", () => {
    const src = readFileSync(
      join(here, "../../../components/app-shell-layout.tsx"),
      "utf8",
    );
    expect(src).toContain("visibleAgentBottomNav");
    expect(src).toContain("AGENT_CRITICAL_UI.bottomNav");
    expect(AGENT_BOTTOM_NAV).toEqual(["agent", "autodialer", "callbacks", "leads"]);
  });
});
