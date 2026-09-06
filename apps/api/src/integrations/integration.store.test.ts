import { describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { IntegrationStore } from "./integration.store.js";

describe("IntegrationStore", () => {
  it("stores Telnyx API key without returning secret values", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "atlas-int-"));
    const store = new IntegrationStore(dir);

    const saved = store.upsert({
      definitionId: "numbers.telnyx",
      enabled: true,
      settings: { defaultCountry: "FR" },
      secrets: { apiKey: "KEY_LIVE_SHOULD_NOT_LEAK" },
    });

    expect(saved.secretsConfigured).toContain("apiKey");
    expect(JSON.stringify(saved)).not.toContain("KEY_LIVE_SHOULD_NOT_LEAK");
    expect(saved.status).toBe("configured");

    const test = store.test("numbers.telnyx");
    expect(test.ok).toBe(true);
    expect(test.detail).toMatch(/Credentials stored|adapter|looks complete|connectivity probe/i);
  });

  it("keeps mock numbers disabled by default", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "atlas-int-"));
    const store = new IntegrationStore(dir);
    const mock = store.getPublic("numbers.mock");
    expect(mock.enabled).toBe(false);
    expect(mock.status).toBe("disabled");
  });

  it("enables mock numbers when explicitly turned on", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "atlas-int-"));
    const store = new IntegrationStore(dir);
    const saved = store.upsert({
      definitionId: "numbers.mock",
      enabled: true,
      settings: {},
    });
    expect(saved.status).toBe("ready_mock");
    expect(store.test("numbers.mock").ok).toBe(true);
  });
});
