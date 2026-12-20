import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  computeTwilioSignature,
  safeSignatureEqual,
  verifyTwilioSignature,
} from "../src/twilio-signature.js";

/**
 * Official example from Twilio's webhook-security documentation:
 * https://www.twilio.com/docs/usage/webhooks/webhooks-security
 *
 * URL:    https://mycompany.com/myapp.php?foo=1&bar=2
 * Params: CallSid=CA1234567890ABCDE, Caller=+12349013030, Digits=1234,
 *         From=+12349013030, To=+18005551212
 * Token:  12345
 * Signature: 0/KCTR6DLpKmkAf8muzZqo1nDgQ=
 */
const DOC_URL = "https://mycompany.com/myapp.php?foo=1&bar=2";
const DOC_PARAMS = {
  CallSid: "CA1234567890ABCDE",
  Caller: "+12349013030",
  Digits: "1234",
  From: "+12349013030",
  To: "+18005551212",
};
const DOC_TOKEN = "12345";
const DOC_SIGNATURE = "0/KCTR6DLpKmkAf8muzZqo1nDgQ=";

describe("computeTwilioSignature", () => {
  it("reproduces Twilio's documented example signature", () => {
    expect(
      computeTwilioSignature({ url: DOC_URL, params: DOC_PARAMS, authToken: DOC_TOKEN }),
    ).toBe(DOC_SIGNATURE);
  });

  it("sorts parameter names and appends repeated values in order", () => {
    const sorted = computeTwilioSignature({
      url: "https://example.test/hook",
      params: { b: "2", a: "1" },
      authToken: "token",
    });
    const alreadySorted = computeTwilioSignature({
      url: "https://example.test/hook",
      params: { a: "1", b: "2" },
      authToken: "token",
    });
    expect(sorted).toBe(alreadySorted);

    // Array bodies (repeated form fields) are appended one value at a time.
    const repeated = computeTwilioSignature({
      url: "https://example.test/hook",
      params: { a: ["1", "2"] },
      authToken: "token",
    });
    const expected = createHmac("sha1", "token")
      .update(Buffer.from("https://example.test/hooka1a2", "utf8"))
      .digest("base64");
    expect(repeated).toBe(expected);
  });

  it("changes when the URL, params, or token change", () => {
    const base = computeTwilioSignature({ url: DOC_URL, params: DOC_PARAMS, authToken: DOC_TOKEN });
    expect(computeTwilioSignature({ url: `${DOC_URL}x`, params: DOC_PARAMS, authToken: DOC_TOKEN })).not.toBe(base);
    expect(
      computeTwilioSignature({ url: DOC_URL, params: { ...DOC_PARAMS, Digits: "1235" }, authToken: DOC_TOKEN }),
    ).not.toBe(base);
    expect(computeTwilioSignature({ url: DOC_URL, params: DOC_PARAMS, authToken: "54321" })).not.toBe(base);
  });

  it("handles a missing body", () => {
    expect(() =>
      computeTwilioSignature({ url: DOC_URL, params: null, authToken: DOC_TOKEN }),
    ).not.toThrow();
  });
});

describe("verifyTwilioSignature", () => {
  it("accepts a genuine signature", () => {
    expect(
      verifyTwilioSignature({
        signature: DOC_SIGNATURE,
        url: DOC_URL,
        params: DOC_PARAMS,
        authToken: DOC_TOKEN,
      }),
    ).toBe(true);
  });

  it("rejects a forged signature (unsigned call-state spoofing)", () => {
    expect(
      verifyTwilioSignature({
        signature: "forged-signature-value",
        url: DOC_URL,
        params: { ...DOC_PARAMS, CallStatus: "completed" },
        authToken: DOC_TOKEN,
      }),
    ).toBe(false);
  });

  it("rejects a missing signature or empty auth token", () => {
    expect(
      verifyTwilioSignature({ signature: undefined, url: DOC_URL, params: DOC_PARAMS, authToken: DOC_TOKEN }),
    ).toBe(false);
    expect(
      verifyTwilioSignature({ signature: "", url: DOC_URL, params: DOC_PARAMS, authToken: DOC_TOKEN }),
    ).toBe(false);
    expect(
      verifyTwilioSignature({ signature: DOC_SIGNATURE, url: DOC_URL, params: DOC_PARAMS, authToken: "" }),
    ).toBe(false);
  });

  it("rejects a signature computed for a different URL", () => {
    const forged = computeTwilioSignature({
      url: "https://attacker.test/hook",
      params: DOC_PARAMS,
      authToken: DOC_TOKEN,
    });
    expect(
      verifyTwilioSignature({ signature: forged, url: DOC_URL, params: DOC_PARAMS, authToken: DOC_TOKEN }),
    ).toBe(false);
  });

  it("accepts any of the supplied proxy URL candidates", () => {
    const proxied = computeTwilioSignature({
      url: "https://atlascall-api.onrender.com/telephony/webhooks/twilio/status?atlasCallId=call_1",
      params: { CallSid: "CA1", CallStatus: "completed" },
      authToken: DOC_TOKEN,
    });
    expect(
      verifyTwilioSignature({
        signature: proxied,
        url: "http://internal:4000/telephony/webhooks/twilio/status?atlasCallId=call_1",
        urls: ["https://atlascall-api.onrender.com/telephony/webhooks/twilio/status?atlasCallId=call_1"],
        params: { CallSid: "CA1", CallStatus: "completed" },
        authToken: DOC_TOKEN,
      }),
    ).toBe(true);
  });
});

describe("safeSignatureEqual", () => {
  it("compares strings of differing lengths without throwing", () => {
    expect(safeSignatureEqual("abc", "abcd")).toBe(false);
    expect(safeSignatureEqual("abc", "abc")).toBe(true);
  });
});
