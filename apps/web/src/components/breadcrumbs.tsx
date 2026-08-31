"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Dictionary } from "@/i18n/types";
import styles from "./breadcrumbs.module.css";

type Props = {
  dict: Dictionary;
};

function labelForSegment(dict: Dictionary, part: string): string {
  const nav = dict.nav as Record<string, string>;
  const map: Record<string, string> = {
    app: nav.dashboard ?? "Dashboard",
    live: nav.live ?? "Live",
    agent: nav.agentDesktop ?? "Agent",
    autodialer: nav.autodialer ?? "Autodialer",
    callbacks: nav.callbacks ?? "Callbacks",
    leads: nav.leads ?? "Leads",
    import: dict.common.import,
    campaigns: nav.campaigns ?? "Campaigns",
    scripts: nav.scripts ?? "Scripts",
    sales: nav.sales ?? "Sales",
    reports: nav.reports ?? "Reports",
    recordings: nav.recordings ?? "Recordings",
    users: nav.users ?? "Users",
    numbers: nav.numbers ?? "Numbers",
    billing: nav.billing ?? "Billing",
    compliance: nav.compliance ?? "Compliance",
    support: nav.support ?? "Support",
    integrations: nav.integrations ?? "Integrations",
    platform: nav.platform ?? "Platform",
    profile: dict.platform?.myProfile ?? "Profile",
    notifications: "Notifications",
  };
  return map[part] ?? part;
}

export function Breadcrumbs({ dict }: Props) {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);

  const crumbs: { label: string; href: string }[] = [];
  let acc = "";

  for (const part of parts) {
    acc += `/${part}`;
    crumbs.push({ label: labelForSegment(dict, part), href: acc });
  }

  if (crumbs.length === 0) return null;

  return (
    <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
      {crumbs.map((c, i) => (
        <span key={c.href}>
          {i > 0 ? <span className={styles.sep} aria-hidden="true">/</span> : null}
          {i === crumbs.length - 1 ? (
            <span className={`${styles.breadcrumb} ${styles.current}`} aria-current="page">{c.label}</span>
          ) : (
            <Link href={c.href} className={styles.breadcrumb}>{c.label}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}
