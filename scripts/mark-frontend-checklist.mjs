import { readFileSync, writeFileSync } from "node:fs";

const p = "docs/FRONTEND_AUDIT_CHECKLIST.md";
let md = readFileSync(p, "utf8");

const done = [
  "apps/web/src/components/app-shell.module.css",
  "apps/web/src/components/app-shell-layout.tsx",
  "apps/web/src/components/marketing-nav.tsx",
  "apps/web/src/app/page.module.css",
  "apps/web/src/components/module-page.module.css",
  "apps/web/src/components/softphone/softphone-panel.module.css",
  "apps/web/src/app/app/agent/agent.module.css",
  "apps/web/src/components/notification-center.module.css",
  "apps/web/src/components/buttons.module.css",
  "apps/web/src/app/globals.css",
  "apps/web/src/app/layout.tsx",
  "apps/web/src/app/api/proxy/[...path]/route.ts",
  "apps/web/src/app/api/demo/enter/route.ts",
  "apps/web/src/components/breadcrumbs.module.css",
  "apps/web/src/components/breadcrumbs.tsx",
  "apps/web/src/components/language-switcher.module.css",
  "apps/web/src/components/role-switcher.module.css",
  "apps/web/src/app/app/leads/leads.module.css",
  "apps/web/src/app/app/campaigns/campaigns.module.css",
];

for (const f of done) {
  md = md.replaceAll(`- [ ] \`${f}\``, `- [x] \`${f}\``);
}

md = md.replace(
  "- [ ] Mobile nav always open / overlay blocking clicks",
  "- [x] Mobile nav always open / overlay blocking clicks",
);
md = md.replace(
  "- [ ] Overlapping / unclickable buttons (z-index / stacking)",
  "- [~] Overlapping / unclickable buttons (z-index / stacking)",
);
md = md.replace("- [ ] CRM Command design polish", "- [~] CRM Command design polish");
md = md.replace(
  "- [ ] App API routes (`/api/*`) smoke",
  "- [~] App API routes (`/api/*`) smoke",
);
md = md.replace(
  "| — | — | Checklist created |",
  "| 2026-09-05 | shell, marketing nav, softphone, agent | Fixed mobile drawer always-open + stacking |",
);

writeFileSync(p, md);
console.log("checklist updated");
