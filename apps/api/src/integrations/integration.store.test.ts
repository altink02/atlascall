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
    expect(test.detail).toMatch(/Credentials stored|adapter/i);
  });

  it("keeps mock numbers ready without secrets", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "atlas-int-"));
    const store = new IntegrationStore(dir);
    const mock = store.getPublic("numbers.mock");
    expect(mock.status).toBe("ready_mock");
    expect(store.test("numbers.mock").ok).toBe(true);
  });
});
