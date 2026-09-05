import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LOCALE_COOKIE, LOCALES } from "@/i18n/config";

const here = dirname(fileURLToPath(import.meta.url));

describe("language switcher locale persistence", () => {
  it("writes the locale cookie and forces a full reload after switch", () => {
    const src = readFileSync(join(here, "../components/language-switcher.tsx"), "utf8");
    expect(src).toContain("setLocaleAction");
    expect(src).toContain("writeLocaleCookie");
    expect(src).toContain("window.location.reload");
    expect(src).toContain(LOCALE_COOKIE);
    expect(LOCALES).toEqual(["en", "sq", "fr"]);
  });

  it("exposes a server action that sets the locale cookie", () => {
    const src = readFileSync(join(here, "set-locale-action.ts"), "utf8");
    expect(src).toContain("cookies()");
    expect(src).toContain("revalidatePath");
    expect(src).toContain("LOCALE_COOKIE");
  });
});
