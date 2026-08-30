"use client";

import Link from "next/link";
import { useState } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import type { Locale } from "@/i18n/config";
import { BrandLogo } from "@/components/marketing/brand-logo";
import styles from "../app/page.module.css";

type Props = {
  brand: string;
  locale: Locale;
  languageLabel: string;
  features: string;
  application: string;
  pricing: string;
  tutorial: string;
  faq: string;
  support: string;
  status: string;
  openApp: string;
  login: string;
  register: string;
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
  tutorial,
  faq,
  support,
  status,
  openApp,
  login,
  register,
  menu,
  close,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <header className={styles.nav}>
      <div className={styles.navInner}>
        <Link href="/" className={styles.logo}>
          <BrandLogo />
          <span>{brand}</span>
        </Link>
        <nav className={styles.navLinks} aria-label="Primary">
          <a href="#tutorial">{tutorial}</a>
          <a href="#features">{features}</a>
          <a href="#pricing">{pricing}</a>
          <a href="#support">{support}</a>
          <a href="#faq">{faq}</a>
          <Link href="/health">{status}</Link>
        </nav>
        <div className={styles.navActions}>
          <LanguageSwitcher locale={locale} label={languageLabel} />
          <Link href="/login" className={styles.btnGhostNav}>
            {login}
          </Link>
          <Link href="/signup" className={styles.btnSecondaryNav}>
            {register}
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
          <a href="#tutorial" onClick={() => setOpen(false)}>{tutorial}</a>
          <a href="#features" onClick={() => setOpen(false)}>{features}</a>
          <a href="#pricing" onClick={() => setOpen(false)}>{pricing}</a>
          <a href="#support" onClick={() => setOpen(false)}>{support}</a>
          <a href="#faq" onClick={() => setOpen(false)}>{faq}</a>
          <Link href="/health" onClick={() => setOpen(false)}>{status}</Link>
          <Link href="/login" onClick={() => setOpen(false)}>{login}</Link>
          <Link href="/signup" onClick={() => setOpen(false)}>{register}</Link>
          <Link href="/api/demo/enter" onClick={() => setOpen(false)}>{openApp}</Link>
        </nav>
      </div>
    </header>
  );
}
