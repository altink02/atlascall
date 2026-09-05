import { describe, expect, it } from "vitest";
import { getCatalog } from "./catalog.js";
import en from "./messages/en.js";
import sq from "./messages/sq.js";
import fr from "./messages/fr.js";
import { modulePagesEn, modulePagesFr, modulePagesSq } from "./messages/partials/module-pages.js";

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
  it("keeps en / sq / fr keys in sync (merged catalogs)", () => {
    const enKeys = leafKeys(getCatalog("en") as unknown as object).sort();
    const sqKeys = leafKeys(getCatalog("sq") as unknown as object).sort();
    const frKeys = leafKeys(getCatalog("fr") as unknown as object).sort();
    expect(sqKeys).toEqual(enKeys);
    expect(frKeys).toEqual(enKeys);
  });

  it("keeps base locale files in sync before merge", () => {
    const enKeys = leafKeys(en as unknown as object).sort();
    const sqKeys = leafKeys(sq as unknown as object).sort();
    const frKeys = leafKeys(fr as unknown as object).sort();
    expect(sqKeys).toEqual(enKeys);
    expect(frKeys).toEqual(enKeys);
  });

  it("keeps module partials in sync across locales", () => {
    const enKeys = leafKeys(modulePagesEn as unknown as object).sort();
    const sqKeys = leafKeys(modulePagesSq as unknown as object).sort();
    const frKeys = leafKeys(modulePagesFr as unknown as object).sort();
    expect(sqKeys).toEqual(enKeys);
    expect(frKeys).toEqual(enKeys);
  });

  it("keeps the brand wordmark identical across locales", () => {
    const brand = getCatalog("en").brand;
    expect(brand.length).toBeGreaterThan(0);
    for (const locale of ["en", "sq", "fr"] as const) {
      expect(getCatalog(locale).brand).toBe(brand);
    }
  });
});
