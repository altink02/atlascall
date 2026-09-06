import { describe, expect, it } from "vitest";
import {
  allowSoftphoneSimulation,
  isRealModeBlocked,
  parseSipConfigPayload,
} from "./sip-client.js";

describe("sip-client", () => {
  it("strips password-bearing payloads to server dial mode", () => {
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
    ).toEqual({ configured: true, dialMode: "server" });
  });

  it("parses server dial mode as ready for outbound", () => {
    expect(
      parseSipConfigPayload({ success: true, data: { configured: false, dialMode: "server" } }),
    ).toEqual({ configured: true, dialMode: "server" });
  });

  it("does not block real mode when dialMode is server", () => {
    expect(
      isRealModeBlocked("real", {
        status: "ok",
        config: { configured: true, dialMode: "server" },
      }),
    ).toBe(false);
    expect(isRealModeBlocked("real", { status: "unauthorized", config: null })).toBe(true);
    expect(isRealModeBlocked("demo", { status: "ok", config: { configured: false } })).toBe(false);
  });

  it("allows simulation only in demo", () => {
    expect(allowSoftphoneSimulation("demo")).toBe(true);
    expect(allowSoftphoneSimulation("real")).toBe(false);
  });
});
