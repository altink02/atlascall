import { describe, expect, it } from "vitest";
import {
  assertOrgOperableAuth,
  assertOrgOperableMutation,
  isOrgOperable,
} from "./org-operable.js";

describe("org-operable", () => {
  it("treats active orgs as operable", () => {
    expect(isOrgOperable({ manualSuspend: false, status: "active" })).toBe(true);
    expect(isOrgOperable({ manualSuspend: false, status: "trial" })).toBe(true);
    expect(isOrgOperable({ manualSuspend: false, status: "overdue" })).toBe(true);
  });

  it("blocks manualSuspend and suspended/archived status", () => {
    expect(isOrgOperable({ manualSuspend: true, status: "active" })).toBe(false);
    expect(isOrgOperable({ manualSuspend: false, status: "suspended" })).toBe(false);
    expect(isOrgOperable({ manualSuspend: false, status: "archived" })).toBe(false);
  });

  it("throws auth and mutation errors with stable codes", () => {
    try {
      assertOrgOperableAuth({ manualSuspend: false, status: "suspended" });
      expect.unreachable();
    } catch (e: unknown) {
      expect((e as { getResponse: () => { code: string } }).getResponse().code).toBe("ORG_SUSPENDED");
    }
    try {
      assertOrgOperableMutation({ manualSuspend: true, status: "active" });
      expect.unreachable();
    } catch (e: unknown) {
      expect((e as { getResponse: () => { code: string } }).getResponse().code).toBe(
        "TENANT_SUSPENDED",
      );
    }
  });
});
