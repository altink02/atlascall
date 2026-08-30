"use client";

import Link from "next/link";
import { useState } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import type { Locale } from "@/i18n/config";
import styles from "../app/page.module.css";

type Props = {
  brand: string;
  locale: Locale;
  languageLabel: string;
  features: string;
  application: string;
  pricing: string;
  status: string;
  openApp: string;
  login: string;
  menu: string;
  close: string;
};

export function MarketingNav({
  brand,
  locale,
  languageLabel,
  features,
  application,
  pricing,
  status,
  openApp,
  login,
  menu,
  close,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <header className={styles.nav}>
      <div className={styles.navInner}>
        <Link href="/" className={styles.logo}>
          <span className={styles.logoIcon}>📞</span>
          <span>{brand}</span>
        </Link>
        <nav className={styles.navLinks} aria-label="Primary">
          <a href="#features">{features}</a>
          <a href="#demo">{application}</a>
          <a href="#pricing">{pricing}</a>
          <Link href="/health">{status}</Link>
        </nav>
        <div className={styles.navActions}>
          <LanguageSwitcher locale={locale} label={languageLabel} />
          <Link href="/login" className={styles.btnGhost}>
            {login}
          </Link>
          <Link href="/api/demo/enter" className={styles.btnNav}>
            {openApp}
          </Link>
        </div>
        <button
          type="button"
          className={styles.navMenuBtn}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? close : menu}
        </button>
        <nav
          className={open ? styles.navDrawer : `${styles.navDrawer} ${styles.navDrawerClosed}`}
          aria-label="Mobile"
        >
          <a href="#features" onClick={() => setOpen(false)}>{features}</a>
          <a href="#demo" onClick={() => setOpen(false)}>{application}</a>
          <a href="#pricing" onClick={() => setOpen(false)}>{pricing}</a>
          <Link href="/health" onClick={() => setOpen(false)}>{status}</Link>
          <Link href="/login" onClick={() => setOpen(false)}>{login}</Link>
          <Link href="/api/demo/enter" onClick={() => setOpen(false)}>{openApp}</Link>
        </nav>
      </div>
    </header>
  );
}
