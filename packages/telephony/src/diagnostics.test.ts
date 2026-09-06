import { describe, expect, it } from "vitest";
import { classifyTelephonyFailure } from "./diagnostics.js";

describe("classifyTelephonyFailure", () => {
  it("maps SIP 403 to authorization with actionable copy", () => {
    const d = classifyTelephonyFailure("Forbidden", 403);
    expect(d.code).toBe("authorization");
    expect(d.machineCode).toBe("SIP_403");
    expect(d.message).toMatch(/IP ACL|caller-ID|permission/i);
    expect(d.sipStatus).toBe(403);
    expect(d.retryable).toBe(false);
  });

  it("maps digest failures to authentication", () => {
    const d = classifyTelephonyFailure("SIP_AUTH_FAILED: could not parse digest challenge");
    expect(d.code).toBe("authentication");
    expect(d.machineCode).toBe("AUTHENTICATION_FAILED");
  });

  it("maps channel limits", () => {
    expect(classifyTelephonyFailure("SIP_CHANNEL_LIMIT: max 1").code).toBe("channel_limit");
  });

  it("maps bare 503 text to SIP_503", () => {
    const d = classifyTelephonyFailure("503 ");
    expect(d.code).toBe("provider_unavailable");
    expect(d.machineCode).toBe("SIP_503");
    expect(d.sipStatus).toBe(503);
  });

  it("maps configuration errors", () => {
    const d = classifyTelephonyFailure("CONFIGURATION_ERROR: TELEPHONY_NOT_CONFIGURED");
    expect(d.code).toBe("configuration_error");
    expect(d.machineCode).toBe("CONFIGURATION_ERROR");
  });
});
