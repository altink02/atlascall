import type { Dictionary } from "./types";
import type { Locale } from "./config";

export function t(
  dict: Dictionary,
  path: string,
  vars?: Record<string, string | number>,
): string {
  const parts = path.split(".");
  let cur: unknown = dict;
  for (const p of parts) {
    if (!cur || typeof cur !== "object") return path;
    const record = cur as Record<string, unknown>;
    if (!(p in record)) return path;
    cur = record[p];
  }
  if (typeof cur !== "string") return path;
  if (!vars) return cur;
  return cur.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`,
  );
}

export function formatMoney(cents: number, locale: Locale): string {
  const tag = locale === "sq" ? "sq-AL" : locale === "fr" ? "fr-FR" : "en-GB";
  return new Intl.NumberFormat(tag, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function formatNumber(value: number, locale: Locale): string {
  const tag = locale === "sq" ? "sq-AL" : locale === "fr" ? "fr-FR" : "en-GB";
  return new Intl.NumberFormat(tag).format(value);
}
