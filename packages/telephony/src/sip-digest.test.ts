import { describe, expect, it } from "vitest";
import {
  buildDigestAuth,
  parseDigest,
  pickDigestQop,
  unquoteDigestValue,
} from "./sip-digest.js";

describe("sip-digest", () => {
  it("strips quotes that sip.js leaves on challenge fields", () => {
    expect(unquoteDigestValue('"sip.commpeak.com"')).toBe("sip.commpeak.com");
    expect(unquoteDigestValue("sip.commpeak.com")).toBe("sip.commpeak.com");
  });

  it("parses sip.js object challenges without baking quotes into the hash", () => {
    const challenge = parseDigest({
      scheme: "Digest",
      realm: '"sip.commpeak.com"',
      nonce: '"abc123"',
      qop: '"auth,auth-int"',
      algorithm: '"MD5"',
    });
    expect(challenge).toEqual({
      realm: "sip.commpeak.com",
      nonce: "abc123",
      qop: "auth",
      algorithm: "MD5",
      opaque: undefined,
    });
  });

  it("picks auth from multi-qop challenges", () => {
    expect(pickDigestQop("auth,auth-int")).toBe("auth");
  });

  it("produces the RFC2617 response for a known vector", () => {
    const challenge = parseDigest(
      'Digest realm="testrealm@host.com", nonce="dcd98b7102dd2f0e8b11d0f600bfb0c093", qop="auth"',
    );
    expect(challenge).not.toBeNull();
    const { headerObject, headerString } = buildDigestAuth(
      "GET",
      "/dir/index.html",
      "Mufasa",
      "Circle Of Life",
      challenge!,
      1,
      "0a4f113b",
    );
    expect(headerObject.response).toBe('"6629fae49393a05397450978507c4ef1"');
    expect(headerString).toContain('response="6629fae49393a05397450978507c4ef1"');
  });

  it("does not hash quoted realm from sip.js objects (regression)", () => {
    const broken = parseDigest({
      scheme: "Digest",
      realm: '"sip.commpeak.com"',
      nonce: '"n1"',
    });
    const ok = parseDigest({
      scheme: "Digest",
      realm: "sip.commpeak.com",
      nonce: "n1",
    });
    const a = buildDigestAuth("REGISTER", "sip:sip.commpeak.com", "u", "p", broken!, 1, "cc");
    const b = buildDigestAuth("REGISTER", "sip:sip.commpeak.com", "u", "p", ok!, 1, "cc");
    expect(a.headerObject.response).toBe(b.headerObject.response);
  });
});
