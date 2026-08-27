import { describe, expect, it } from "vitest";
import en from "./messages/en.js";
import sq from "./messages/sq.js";
import fr from "./messages/fr.js";
import type { Dictionary } from "./types.js";

function leafKeys(obj: object, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") out.push(...leafKeys(v as object, path));
    else out.push(path);
  }
  return out;
}

describe("i18n dictionaries", () => {
  it("keeps en / sq / fr keys in sync", () => {
    const enKeys = leafKeys(en as unknown as object).sort();
    const sqKeys = leafKeys(sq as unknown as object).sort();
    const frKeys = leafKeys(fr as unknown as object).sort();
    expect(sqKeys).toEqual(enKeys);
    expect(frKeys).toEqual(enKeys);
  });

  it("defaults brand to AtlasCall in all locales", () => {
    const all: Dictionary[] = [en, sq, fr];
    for (const d of all) expect(d.brand).toBe("AtlasCall");
  });
});
