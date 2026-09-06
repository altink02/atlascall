import { describe, expect, it } from "vitest";
import { AuditService } from "./audit.service.js";

describe("AuditService", () => {
  it("exports list and CSV methods", () => {
    const svc = new AuditService();
    expect(typeof svc.listForPlatform).toBe("function");
    expect(typeof svc.listForTenant).toBe("function");
    expect(typeof svc.exportCsv).toBe("function");
  });
});
