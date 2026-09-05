import { describe, expect, it } from "vitest";
import { buildSipClientConfig } from "./sip-config.js";

const FULL_ENV = {
  SIP_WS_URL: "wss://sip.example.com",
  SIP_DOMAIN: "sip.example.com",
  SIP_USERNAME: "agent1",
  SIP_PASSWORD: "secret",
  SIP_CALLER_ID: "+33123456789",
};

describe("buildSipClientConfig", () => {
  it("returns configured:false in demo/non-real mode even when SIP env is set", () => {
    expect(buildSipClientConfig("demo", FULL_ENV)).toEqual({ configured: false });
    expect(buildSipClientConfig(undefined, FULL_ENV)).toEqual({ configured: false });
    expect(buildSipClientConfig("", FULL_ENV)).toEqual({ configured: false });
  });

  it("returns configured:true in real mode when all SIP fields are present", () => {
    expect(buildSipClientConfig("real", FULL_ENV)).toEqual({
      configured: true,
      wsUrl: "wss://sip.example.com",
      domain: "sip.example.com",
      username: "agent1",
      password: "secret",
      callerId: "+33123456789",
      uri: "sip:agent1@sip.example.com",
    });
  });

  it("falls back to NEXT_PUBLIC_SIP_WS_URL and username as callerId", () => {
    const cfg = buildSipClientConfig("real", {
      NEXT_PUBLIC_SIP_WS_URL: "wss://alt.example.com",
      SIP_DOMAIN: "alt.example.com",
      SIP_USERNAME: "ops",
      SIP_PASSWORD: "pw",
    });
    expect(cfg.configured).toBe(true);
    expect(cfg.wsUrl).toBe("wss://alt.example.com");
    expect(cfg.callerId).toBe("ops");
    expect(cfg.uri).toBe("sip:ops@alt.example.com");
  });

  it("returns configured:false in real mode when any required SIP field is missing or blank", () => {
    expect(buildSipClientConfig("real", {})).toEqual({ configured: false });
    expect(
      buildSipClientConfig("real", { ...FULL_ENV, SIP_PASSWORD: "   " }),
    ).toEqual({ configured: false });
    expect(
      buildSipClientConfig("real", { ...FULL_ENV, SIP_WS_URL: "", NEXT_PUBLIC_SIP_WS_URL: "" }),
    ).toEqual({ configured: false });
    const { SIP_DOMAIN: _omit, ...withoutDomain } = FULL_ENV;
    expect(buildSipClientConfig("real", withoutDomain)).toEqual({ configured: false });
  });

  it("never leaks credentials when unconfigured", () => {
    const cfg = buildSipClientConfig("real", { SIP_PASSWORD: "secret" });
    expect(cfg).toEqual({ configured: false });
    expect("password" in cfg).toBe(false);
  });
});
