import { describe, expect, it, vi } from "vitest";
import {
  AGENT_CRITICAL_UI,
  allowSoftphoneSimulation,
  fetchSipConfig,
  isRealModeBlocked,
  parseSipConfigPayload,
} from "./sip-client.js";

describe("parseSipConfigPayload", () => {
  it("accepts the standard { success, data } envelope", () => {
    expect(
      parseSipConfigPayload({ success: true, data: { configured: false } }),
    ).toEqual({ configured: false });
  });

  it("requires all SIP fields before treating a payload as configured", () => {
    expect(
      parseSipConfigPayload({
        data: { configured: true, wsUrl: "wss://x", domain: "x", username: "u" },
      }),
    ).toEqual({ configured: false });
    expect(
      parseSipConfigPayload({
        data: {
          configured: true,
          wsUrl: "wss://x",
          domain: "x",
          username: "u",
          password: "p",
        },
      }),
    ).toMatchObject({ configured: true, uri: "sip:u@x" });
  });

  it("rejects malformed payloads", () => {
    expect(parseSipConfigPayload(null)).toBeNull();
    expect(parseSipConfigPayload("nope")).toBeNull();
    expect(parseSipConfigPayload({ data: { configured: "yes" } })).toBeNull();
    expect(parseSipConfigPayload({ data: {} })).toBeNull();
  });
});

describe("isRealModeBlocked", () => {
  it("never blocks demo mode", () => {
    expect(isRealModeBlocked("demo", { status: "ok", config: { configured: false } })).toBe(false);
    expect(isRealModeBlocked("demo", { status: "network", config: null })).toBe(false);
  });

  it("blocks real mode until SIP is confirmed configured", () => {
    expect(isRealModeBlocked("real", { status: "loading", config: null })).toBe(true);
    expect(isRealModeBlocked("real", { status: "ok", config: { configured: false } })).toBe(true);
    expect(isRealModeBlocked("real", { status: "timeout", config: null })).toBe(true);
    expect(isRealModeBlocked("real", { status: "unauthorized", config: null })).toBe(true);
    expect(isRealModeBlocked("real", { status: "malformed", config: null })).toBe(true);
    expect(
      isRealModeBlocked("real", {
        status: "ok",
        config: {
          configured: true,
          wsUrl: "wss://x",
          domain: "x",
          username: "u",
          password: "p",
        },
      }),
    ).toBe(false);
  });
});

describe("allowSoftphoneSimulation", () => {
  it("allows simulation only in demo mode", () => {
    expect(allowSoftphoneSimulation("demo")).toBe(true);
    expect(allowSoftphoneSimulation("real")).toBe(false);
  });
});

describe("fetchSipConfig", () => {
  it("maps 401 to unauthorized", async () => {
    const fetcher = vi.fn(async () => new Response("nope", { status: 401 }));
    const result = await fetchSipConfig(fetcher as unknown as typeof fetch, 1000);
    expect(result.status).toBe("unauthorized");
    expect(result.config).toBeNull();
  });

  it("maps timeouts", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });
    const result = await fetchSipConfig(fetcher as unknown as typeof fetch, 20);
    expect(result.status).toBe("timeout");
  });

  it("maps malformed JSON", async () => {
    const fetcher = vi.fn(async () => new Response("not-json", { status: 200 }));
    const result = await fetchSipConfig(fetcher as unknown as typeof fetch, 1000);
    expect(result.status).toBe("malformed");
  });

  it("parses a configured payload", async () => {
    const body = {
      success: true,
      data: {
        configured: true,
        wsUrl: "wss://sip.example.com",
        domain: "sip.example.com",
        username: "a",
        password: "b",
      },
    };
    const fetcher = vi.fn(
      async () =>
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    const result = await fetchSipConfig(fetcher as unknown as typeof fetch, 1000);
    expect(result.status).toBe("ok");
    expect(result.config?.configured).toBe(true);
  });
});

describe("AGENT_CRITICAL_UI", () => {
  it("names the agent-critical regions used by the desktop", () => {
    expect(Object.values(AGENT_CRITICAL_UI)).toEqual(
      expect.arrayContaining([
        "agent-workspace",
        "agent-call-status",
        "agent-lead",
        "agent-script",
        "agent-disposition",
        "agent-softphone",
        "agent-manual-dial",
        "agent-bottom-nav",
      ]),
    );
  });
});
