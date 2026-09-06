import { describe, expect, it, vi, beforeEach } from "vitest";
import { PlatformSettingsService } from "./platform-settings.service.js";

describe("PlatformSettingsService", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("allows platform admin during maintenance", async () => {
    const svc = new PlatformSettingsService();
    vi.spyOn(svc, "get").mockResolvedValue({
      maintenanceMode: true,
      maintenanceMessage: "Down for upgrades",
    });
    await expect(svc.assertAllowsRole("PLATFORM_SUPER_ADMIN")).resolves.toBeUndefined();
  });

  it("blocks tenant roles during maintenance", async () => {
    const svc = new PlatformSettingsService();
    vi.spyOn(svc, "get").mockResolvedValue({
      maintenanceMode: true,
      maintenanceMessage: "Down for upgrades",
    });
    await expect(svc.assertAllowsRole("TENANT_ADMIN")).rejects.toMatchObject({
      response: { code: "MAINTENANCE_MODE" },
    });
  });

  it("allows tenants when maintenance is off", async () => {
    const svc = new PlatformSettingsService();
    vi.spyOn(svc, "get").mockResolvedValue({
      maintenanceMode: false,
      maintenanceMessage: "unused",
    });
    await expect(svc.assertAllowsRole("AGENT")).resolves.toBeUndefined();
  });
});
