"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  LOCALES,
  LOCALE_COOKIE,
  LOCALE_LABELS,
  type Locale,
} from "@/i18n/config";
import { setLocaleAction } from "@/i18n/set-locale-action";
import styles from "./language-switcher.module.css";

type Props = {
  locale: Locale;
  label: string;
};

/** Mirror the http cookie so the next navigation/reload always carries the locale. */
function writeLocaleCookie(locale: Locale) {
  const maxAge = 60 * 60 * 24 * 365;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

export function LanguageSwitcher({ locale, label }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState<Locale>(locale);

  useEffect(() => {
    setValue(locale);
  }, [locale]);

  function onChange(next: string) {
    if (!LOCALES.includes(next as Locale) || next === value) return;
    const selected = next as Locale;
    setValue(selected);
    writeLocaleCookie(selected);

    startTransition(() => {
      void (async () => {
        try {
          await setLocaleAction(selected);
        } catch {
          // Fall back to the route handler if the server action fails.
          await fetch("/api/locale", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ locale: selected }),
          }).catch(() => undefined);
        }
        // router.refresh() often omits a cookie just set in the same tick
        // (Next.js cookie race). Full reload guarantees server components
        // re-read atlascall_locale.
        router.refresh();
        window.location.reload();
      })();
    });
  }

  return (
    <label className={styles.wrap}>
      <span className={styles.sr}>{label}</span>
      <select
        className={styles.select}
        value={value}
        disabled={pending}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
      >
        {LOCALES.map((code) => (
          <option key={code} value={code}>
            {LOCALE_LABELS[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
