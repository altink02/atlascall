"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  LOCALES,
  LOCALE_LABELS,
  type Locale,
} from "@/i18n/config";
import styles from "./language-switcher.module.css";

type Props = {
  locale: Locale;
  label: string;
};

export function LanguageSwitcher({ locale, label }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  async function onChange(next: string) {
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    });
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <label className={styles.wrap}>
      <span className={styles.sr}>{label}</span>
      <select
        className={styles.select}
        value={locale}
        disabled={pending}
        aria-label={label}
        onChange={(e) => void onChange(e.target.value)}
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
