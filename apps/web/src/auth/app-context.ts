import "server-only";
import { getAuthContext } from "@/auth/get-auth-context";
import { getDictionary, getLocale } from "@/i18n/get-dictionary";

export async function getAppContext() {
  const locale = await getLocale();
  const [dict, auth] = await Promise.all([
    getDictionary(locale),
    getAuthContext(),
  ]);
  return { locale, dict, ...auth, authMode: auth.mode };
}
