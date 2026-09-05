import { describe, expect, it } from "vitest";
import {
  allowSoftphoneSimulation,
  isRealModeBlocked,
  parseSipConfigPayload,
} from "./sip-client.js";

describe("sip-client", () => {
  it("never accepts password-bearing payloads as configured", () => {
    expect(
      parseSipConfigPayload({
        success: true,
        data: {
          configured: true,
          wsUrl: "wss://x",
          domain: "x",
          username: "u",
          password: "secret",
        },
      }),
    ).toEqual({ configured: false, dialMode: "server" });
  });

  it("parses server dial mode without secrets", () => {
    expect(
      parseSipConfigPayload({ success: true, data: { configured: false, dialMode: "server" } }),
    ).toEqual({ configured: false, dialMode: "server" });
  });

  it("blocks browser softphone in real mode always", () => {
    expect(isRealModeBlocked("real", { status: "ok", config: { configured: false } })).toBe(true);
    expect(isRealModeBlocked("demo", { status: "ok", config: { configured: false } })).toBe(false);
  });

  it("allows simulation only in demo", () => {
    expect(allowSoftphoneSimulation("demo")).toBe(true);
    expect(allowSoftphoneSimulation("real")).toBe(false);
  });
});
