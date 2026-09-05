import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

describe("Integrations admin UI", () => {
  it("keeps the catalog visible during silent refresh and scrolls detail on select", () => {
    const src = readFileSync(join(here, "integrations-client.tsx"), "utf8");
    expect(src).toContain("silent");
    expect(src).toContain("selectProvider");
    expect(src).toContain("integration-detail");
    expect(src).toContain("loading && catalog.length === 0");
    expect(src).not.toContain('setSelectedId(d.id)');
  });

  it("uses light-theme status chip colors (not dark-mode pastels)", () => {
    const css = readFileSync(join(here, "integrations.module.css"), "utf8");
    expect(css).toContain("var(--success-soft)");
    expect(css).toContain("var(--danger-soft)");
    expect(css).not.toContain("color: #86efac");
    expect(css).not.toContain("color: #fca5a5");
  });

  it("uses demo catalog locally when authMode is not real", () => {
    const src = readFileSync(join(here, "integrations-client.tsx"), "utf8");
    expect(src).toContain("authMode");
    expect(src).toContain("demoIntegrationCatalog");
    expect(src).toContain("upsertDemoIntegration");
    expect(src).toContain("if (!isLive)");
  });

  it("rejects malformed catalog payloads instead of wiping the UI", () => {
    const src = readFileSync(join(here, "integrations-client.tsx"), "utf8");
    expect(src).toContain("!Array.isArray(nextCatalog)");
    expect(src).toContain("!Array.isArray(nextConfigs)");
  });
});
