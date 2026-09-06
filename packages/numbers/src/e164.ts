import type { NumberKind } from "./types.js";

/**
 * Normalize and validate E.164 for DID attach / inventory.
 * Accepts spaces, dashes, parentheses; requires leading + or adds it.
 */
export function normalizeDidE164(raw: string): string {
  const trimmed = raw.trim().replace(/[\s().-]/g, "");
  if (!trimmed) {
    throw new Error("INVALID_E164: number required");
  }
  const withPlus = trimmed.startsWith("+") ? trimmed : `+${trimmed}`;
  if (!/^\+[1-9]\d{7,14}$/.test(withPlus)) {
    throw new Error("INVALID_E164: expected E.164 like +33123456789");
  }
  return withPlus;
}

/** Best-effort country + kind from E.164 (FR-focused; others → XX / geographic). */
export function inferDidMeta(e164: string): { country: string; kind: NumberKind } {
  if (e164.startsWith("+33")) {
    // FR mobiles: +336 / +337
    if (e164.startsWith("+336") || e164.startsWith("+337")) {
      return { country: "FR", kind: "mobile" };
    }
    if (e164.startsWith("+338")) {
      return { country: "FR", kind: "tollfree" };
    }
    return { country: "FR", kind: "geographic" };
  }
  if (e164.startsWith("+32")) return { country: "BE", kind: "geographic" };
  if (e164.startsWith("+49")) return { country: "DE", kind: "geographic" };
  if (e164.startsWith("+44")) return { country: "GB", kind: "geographic" };
  if (e164.startsWith("+1")) return { country: "US", kind: "geographic" };
  return { country: "XX", kind: "geographic" };
}
