import { describe, expect, it } from "vitest";
import { buildSipClientConfig } from "./sip-config.js";

const FULL_ENV = {
  SIP_WS_URL: "wss://sip.example.com",
  SIP_DOMAIN: "sip.example.com",
  SIP_USERNAME: "agent1",
  SIP_PASSWORD: "secret",
  SIP_CALLER_ID: "+33123456789",
  SIP_PROVIDER: "commpeak",
};

describe("buildSipClientConfig", () => {
  it("returns configured:false in demo mode", () => {
    expect(buildSipClientConfig("demo", FULL_ENV)).toEqual({ configured: false });
  });

  it("marks real mode as server dial without exposing password", () => {
    const cfg = buildSipClientConfig("real", FULL_ENV);
    expect(cfg.configured).toBe(true);
    expect(cfg.dialMode).toBe("server");
    expect("password" in cfg).toBe(false);
    expect(JSON.stringify(cfg)).not.toContain("secret");
  });
});
