import type { Locale } from "./config";
import type { Dictionary } from "./types";
import en from "./messages/en";
import sq from "./messages/sq";
import fr from "./messages/fr";
import { modulePagesEn, modulePagesFr, modulePagesSq } from "./messages/partials/module-pages";

function mergeModulePages(
  base: Record<string, unknown>,
  partial: typeof modulePagesEn | typeof modulePagesFr | typeof modulePagesSq,
): Dictionary {
  const b = base as Dictionary;
  return {
    ...b,
    common: { ...b.common, ...partial.common },
    usersPage: { ...b.usersPage, ...partial.usersPage },
    recordingsPage: { ...b.recordingsPage, ...partial.recordingsPage },
    livePage: { ...b.livePage, ...partial.livePage },
    platform: { ...b.platform, ...partial.platform },
    autodialerUi: { ...b.autodialerUi, ...partial.autodialerUi },
    compliancePage: partial.compliancePage,
    campaignsPage: partial.campaignsPage,
    salesPage: partial.salesPage,
    scriptsPage: partial.scriptsPage,
  };
}

const catalogs: Record<Locale, Dictionary> = {
  en: mergeModulePages(en, modulePagesEn),
  sq: mergeModulePages(sq, modulePagesSq),
  fr: mergeModulePages(fr, modulePagesFr),
};

export function getCatalog(locale: Locale): Dictionary {
  return catalogs[locale];
}
