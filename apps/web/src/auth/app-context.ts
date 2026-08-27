import "server-only";
import { getDemoRole } from "@/auth/get-role";
import { getDictionary, getLocale } from "@/i18n/get-dictionary";

export async function getAppContext() {
  const locale = await getLocale();
  const [dict, role] = await Promise.all([
    getDictionary(locale),
    getDemoRole(),
  ]);
  return { locale, dict, role };
}
