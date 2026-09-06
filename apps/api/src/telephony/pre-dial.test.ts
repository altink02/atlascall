import { describe, expect, it } from "vitest";
import { mapEligibilityReason, preDialBlocked, preDialOk } from "./pre-dial.js";

describe("pre-dial helpers", () => {
  it("maps eligibility reasons to PreDialBlockCode", () => {
    expect(mapEligibilityReason("SUPPRESSION_LIST")).toBe("DNC_SUPPRESSED");
    expect(mapEligibilityReason("MISSING_REQUIRED_CONSENT")).toBe("MISSING_REQUIRED_CONSENT");
    expect(mapEligibilityReason("NO_TELEPHONY")).toBe("TELEPHONY_UNHEALTHY");
    expect(mapEligibilityReason("CAMPAIGN_DISABLED")).toBe("CAMPAIGN_DISABLED");
  });

  it("builds blocked / ok results with path", () => {
    const blocked = preDialBlocked("campaign", "DNC_SUPPRESSED", "on DNC");
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.codes).toContain("DNC_SUPPRESSED");
      expect(blocked.path).toBe("campaign");
    }
    const ok = preDialOk("free_test", ["partial"]);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.notes?.[0]).toMatch(/partial/);
  });
});
