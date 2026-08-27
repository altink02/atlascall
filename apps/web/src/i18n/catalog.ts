import type { Locale } from "./config";
import type { Dictionary } from "./types";
import en from "./messages/en";
import sq from "./messages/sq";
import fr from "./messages/fr";

const catalogs: Record<Locale, Dictionary> = { en, sq, fr };

export function getCatalog(locale: Locale): Dictionary {
  return catalogs[locale];
}
