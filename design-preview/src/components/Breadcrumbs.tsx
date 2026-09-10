import { Link, useLocation } from "react-router-dom";
import type { Locale } from "../i18n/index";
import { t } from "../i18n/index";

const PATH_KEYS: Record<string, string> = {
  "": "nav.dashboard",
  live: "nav.live",
  agent: "nav.agent",
  autodialer: "nav.autodialer",
  callbacks: "nav.callbacks",
  leads: "nav.leads",
  import: "common.import",
  campaigns: "nav.campaigns",
  scripts: "nav.scripts",
  sales: "nav.salesModule",
  reports: "nav.reports",
  recordings: "nav.recordings",
  users: "nav.users",
  numbers: "nav.numbers",
  billing: "nav.subscription",
  compliance: "nav.compliance",
  support: "nav.support",
  settings: "nav.settings",
  integrations: "nav.integrations",
  status: "nav.status",
  profile: "nav.profile",
  notifications: "nav.notifications",
  platform: "nav.platform",
  approvals: "nav.approvals",
  clients: "nav.clients",
};

export function Breadcrumbs({ locale }: { locale: Locale }) {
  const { pathname } = useLocation();
  const parts = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; path: string }[] = [{ label: t(locale, "nav.home"), path: "/" }];

  let acc = "";
  for (const part of parts) {
    acc += `/${part}`;
    const key = PATH_KEYS[part];
    crumbs.push({ label: key ? t(locale, key) : part, path: acc });
  }

  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      {crumbs.map((c, i) => (
        <span key={c.path} className="crumb-wrap">
          {i > 0 ? <span className="crumb-sep" aria-hidden="true">/</span> : null}
          {i === crumbs.length - 1 ? (
            <span className="crumb current" aria-current="page">{c.label}</span>
          ) : (
            <Link to={c.path} className="crumb">{c.label}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}
