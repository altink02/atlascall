"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  type Locale,
} from "@/i18n/config";

export async function setLocaleAction(next: string): Promise<Locale> {
  const locale = isLocale(next) ? next : DEFAULT_LOCALE;
  const jar = await cookies();
  jar.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  // Revalidate the whole tree — locale is read in root layout + every page.
  revalidatePath("/", "layout");
  return locale;
}
