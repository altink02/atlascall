import { describe, expect, it } from "vitest";
import { CommPeakProvider } from "../src/commpeak-provider.js";
import { FakeSipUaClient } from "../src/fake-sip-ua.js";
import {
  loadSipProviderConfig,
  safeSipLogMessage,
  validateE164,
  type SipProviderConfig,
} from "../src/sip-types.js";

const baseConfig: SipProviderConfig = {
  provider: "commpeak",
  username: "user1",
  password: "unit-test-only",
  domain: "sip.commpeak.com",
  port: 5060,
  transport: "udp",
  channelLimit: 1,
  inviteTimeoutMs: 1000,
};

describe("validateE164", () => {
  it("accepts valid E.164", () => {
    expect(validateE164("+33123456789")).toBe("+33123456789");
  });

  it("rejects invalid destination number", () => {
    expect(() => validateE164("33123456789")).toThrow(/INVALID_DESTINATION/);
    expect(() => validateE164("not-a-number")).toThrow(/INVALID_DESTINATION/);
    expect(() => validateE164("+123")).toThrow(/INVALID_DESTINATION/);
  });
});

describe("loadSipProviderConfig", () => {
  it("throws when SIP credentials are missing", () => {
    expect(() =>
      loadSipProviderConfig({
        SIP_PROVIDER: "commpeak",
        SIP_USERNAME: "",
        SIP_PASSWORD: "",
      }),
    ).toThrow(/SIP_CREDENTIALS_MISSING/);
  });

  it("returns null when provider is not a SIP trunk", () => {
    expect(loadSipProviderConfig({ SIP_PROVIDER: "twilio" })).toBeNull();
  });

  it("loads CommPeak config from env", () => {
    const cfg = loadSipProviderConfig({
      SIP_PROVIDER: "commpeak",
      SIP_USERNAME: "u",
      SIP_PASSWORD: "p",
      SIP_DOMAIN: "sip.commpeak.com",
      SIP_PORT: "5060",
      SIP_TRANSPORT: "udp",
      SIP_CHANNEL_LIMIT: "1",
    });
    expect(cfg?.username).toBe("u");
    expect(cfg?.domain).toBe("sip.commpeak.com");
    expect(cfg?.transport).toBe("udp");
  });

  it("loads DidHub defaults from env", () => {
    const cfg = loadSipProviderConfig({
      SIP_PROVIDER: "didhub",
      SIP_USERNAME: "trunk_abc",
      SIP_PASSWORD: "p",
      SIP_CALLER_ID: "+38344425648",
    });
    expect(cfg?.provider).toBe("didhub");
    expect(cfg?.domain).toBe("sip.didhub.io");
    expect(cfg?.transport).toBe("tcp");
    expect(cfg?.callerId).toBe("+38344425648");
  });
});

describe("safeSipLogMessage", () => {
  it("never leaves password or bearer tokens in logs", () => {
    expect(safeSipLogMessage("password=super-secret")).toContain("***");
    expect(safeSipLogMessage("Authorization: Bearer abc.def.ghi")).toContain("***");
    expect(safeSipLogMessage("password=super-secret")).not.toContain("super-secret");
  });
});

describe("CommPeakProvider", () => {
  it("fails registration when UA rejects", async () => {
    const ua = new FakeSipUaClient();
    ua.registerFailReason = "Forbidden";
    const provider = new CommPeakProvider(baseConfig, ua);
    await expect(provider.register()).rejects.toThrow(/SIP_REGISTER_FAILED/);
  });

  it("initiates a call successfully (ringing)", async () => {
    const ua = new FakeSipUaClient();
    const provider = new CommPeakProvider(baseConfig, ua);
    await provider.connect();
    const result = await provider.makeCall("+33123456789");
    expect(result.status).toBe("ringing");
    expect(result.callId).toBeTruthy();
    expect(ua.invites).toEqual(["+33123456789"]);
  });

  it("marks rejected calls as failed", async () => {
    const ua = new FakeSipUaClient();
    ua.inviteScript = {
      responses: [{ code: 486, reason: "Busy Here", phase: "failed" }],
    };
    const provider = new CommPeakProvider(baseConfig, ua);
    await provider.connect();
    const result = await provider.makeCall("+33123456789");
    expect(result.status).toBe("failed");
    expect(await provider.getSipCallStatus(result.callId)).toBe("failed");
  });

  it("terminates an active call", async () => {
    const ua = new FakeSipUaClient();
    ua.inviteScript = {
      responses: [
        { code: 180, reason: "Ringing", phase: "ringing" },
        { code: 200, reason: "OK", phase: "answered" },
      ],
    };
    const provider = new CommPeakProvider(baseConfig, ua);
    await provider.connect();
    const result = await provider.makeCall("+33123456789");
    expect(result.status).toBe("answered");
    await provider.hangup(result.callId);
    expect(await provider.getSipCallStatus(result.callId)).toBe("ended");
    expect(ua.byes).toContain(result.callId);
  });

  it("surfaces provider timeout", async () => {
    const ua = new FakeSipUaClient();
    ua.inviteTimeoutMs = 20;
    const provider = new CommPeakProvider({ ...baseConfig, inviteTimeoutMs: 20 }, ua);
    await provider.connect();
    const result = await provider.makeCall("+33123456789");
    expect(result.status).toBe("failed");
    expect(result.detail).toMatch(/SIP_TIMEOUT/);
  });

  it("rejects invalid destination before INVITE", async () => {
    const ua = new FakeSipUaClient();
    const provider = new CommPeakProvider(baseConfig, ua);
    await provider.connect();
    await expect(provider.makeCall("12345")).rejects.toThrow(/INVALID_DESTINATION/);
    expect(ua.invites).toHaveLength(0);
  });

  
  it("passes callerId into invite", async () => {
    const ua = new FakeSipUaClient();
    const provider = new CommPeakProvider(baseConfig, ua);
    await provider.connect();
    await provider.makeCall("+33123456789", { callerId: "+441234567890" });
    expect(ua.invites).toEqual(["+33123456789"]);
    expect(ua.inviteCallerIds).toEqual(["+441234567890"]);
  });

  it("auto-registers before makeCall when not connected", async () => {
    const ua = new FakeSipUaClient();
    const provider = new CommPeakProvider(baseConfig, ua);
    const result = await provider.makeCall("+33123456789");
    expect(ua.registered).toBe(true);
    expect(ua.invites).toEqual(["+33123456789"]);
    expect(result.status).toBe("ringing");
  });
});
