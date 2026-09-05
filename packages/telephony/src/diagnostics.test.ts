import { describe, expect, it } from "vitest";
import { classifyTelephonyFailure } from "./diagnostics.js";

describe("classifyTelephonyFailure", () => {
  it("maps SIP 403 to authorization with actionable copy", () => {
    const d = classifyTelephonyFailure("Forbidden", 403);
    expect(d.code).toBe("authorization");
    expect(d.message).toMatch(/IP ACL|caller-ID|permission/i);
    expect(d.sipStatus).toBe(403);
  });

  it("maps digest failures to authentication", () => {
    const d = classifyTelephonyFailure("SIP_AUTH_FAILED: could not parse digest challenge");
    expect(d.code).toBe("authentication");
  });

  it("maps channel limits", () => {
    expect(classifyTelephonyFailure("SIP_CHANNEL_LIMIT: max 1").code).toBe("channel_limit");
  });
});
