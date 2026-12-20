import { computeTwilioSignature } from "@atlascall/telephony";
import { describe, expect, it } from "vitest";
import { buildWebhookUrlCandidates, isTwilioWebhookAuthorized } from "./twilio-webhook-auth.js";

const AUTH_TOKEN = "test-auth-token";
const RAW_URL = "/telephony/webhooks/twilio/status?atlasCallId=call_123";
const PUBLIC_BASE = "https://atlascall-api.onrender.com";
const PARAMS = {
  CallSid: "CA1234567890",
  CallStatus: "completed",
  AccountSid: "AC123",
};

function signatureFor(url: string, params: Record<string, unknown> = PARAMS, token = AUTH_TOKEN) {
  return computeTwilioSignature({ url, params, authToken: token });
}

describe("buildWebhookUrlCandidates", () => {
  it("builds candidates from public env bases", () => {
    const urls = buildWebhookUrlCandidates({
      rawUrl: RAW_URL,
      env: { API_PUBLIC_URL: `${PUBLIC_BASE}/`, RENDER_EXTERNAL_URL: "https://internal.example" },
    } as { rawUrl: string; env: NodeJS.ProcessEnv });

    expect(urls).toContain(`${PUBLIC_BASE}${RAW_URL}`);
    expect(urls).toContain(`https://internal.example${RAW_URL}`);
  });

  it("ignores unrelated env values and empty request targets", () => {
    const urls = buildWebhookUrlCandidates({
      rawUrl: RAW_URL,
      env: { API_PUBLIC_URL: "not-a-url" },
    } as { rawUrl: string; env: NodeJS.ProcessEnv });
    expect(urls).toEqual([]);
    expect(buildWebhookUrlCandidates({ rawUrl: "", env: {} as NodeJS.ProcessEnv })).toEqual([]);
  });

  it("adds the request origin last so proxy headers also verify", () => {
    const urls = buildWebhookUrlCandidates({
      rawUrl: RAW_URL,
      requestOrigin: "https://api.atlascall.example",
      env: {} as NodeJS.ProcessEnv,
    });
    expect(urls).toEqual([`https://api.atlascall.example${RAW_URL}`]);
  });
});

describe("isTwilioWebhookAuthorized", () => {
  const env = { TWILIO_AUTH_TOKEN: AUTH_TOKEN, API_PUBLIC_URL: PUBLIC_BASE, NODE_ENV: "production" } as NodeJS.ProcessEnv;

  it("accepts a signature Twilio would send for the public URL", () => {
    expect(
      isTwilioWebhookAuthorized({
        signature: signatureFor(`${PUBLIC_BASE}${RAW_URL}`),
        rawUrl: RAW_URL,
        params: PARAMS,
        env,
      }),
    ).toBe(true);
  });

  it("rejects an unsigned request in production", () => {
    expect(
      isTwilioWebhookAuthorized({ signature: undefined, rawUrl: RAW_URL, params: PARAMS, env }),
    ).toBe(false);
  });

  it("rejects a forged signature that flips call state", () => {
    const forged = computeTwilioSignature({
      url: `${PUBLIC_BASE}${RAW_URL}`,
      params: { ...PARAMS, CallStatus: "answered" },
      authToken: "wrong-token",
    });
    expect(
      isTwilioWebhookAuthorized({ signature: forged, rawUrl: RAW_URL, params: PARAMS, env }),
    ).toBe(false);
  });

  it("rejects a signature computed for a different URL (replay across routes)", () => {
    const otherRoute = signatureFor(`${PUBLIC_BASE}/telephony/webhooks/commpeak`);
    expect(
      isTwilioWebhookAuthorized({ signature: otherRoute, rawUrl: RAW_URL, params: PARAMS, env }),
    ).toBe(false);
  });

  it("fails closed in production when TWILIO_AUTH_TOKEN is missing", () => {
    expect(
      isTwilioWebhookAuthorized({
        signature: signatureFor(`${PUBLIC_BASE}${RAW_URL}`, PARAMS, "any"),
        rawUrl: RAW_URL,
        params: PARAMS,
        env: { API_PUBLIC_URL: PUBLIC_BASE, NODE_ENV: "production" } as NodeJS.ProcessEnv,
      }),
    ).toBe(false);
  });

  it("skips verification outside production and reports why", () => {
    const reasons: string[] = [];
    expect(
      isTwilioWebhookAuthorized({
        signature: undefined,
        rawUrl: RAW_URL,
        params: PARAMS,
        env: { NODE_ENV: "development" } as NodeJS.ProcessEnv,
        onSkip: (reason) => reasons.push(reason),
      }),
    ).toBe(true);
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toMatch(/TWILIO_AUTH_TOKEN/);
  });

  it("rejects when no absolute URL can be derived", () => {
    expect(
      isTwilioWebhookAuthorized({
        signature: "anything",
        rawUrl: RAW_URL,
        params: PARAMS,
        env: { TWILIO_AUTH_TOKEN: AUTH_TOKEN, NODE_ENV: "production" } as NodeJS.ProcessEnv,
      }),
    ).toBe(false);
  });
});
