# AtlasCall Module Documentation

Per-module reference for the web application (`apps/web`).

| # | Module | Doc | Route |
|---|--------|-----|-------|
| 01 | Dashboard | [01-dashboard.md](./01-dashboard.md) | `/app` |
| 02 | Agent Desktop | [02-agent.md](./02-agent.md) | `/app/agent` |
| 03 | Autodialer | [03-autodialer.md](./03-autodialer.md) | `/app/autodialer` |
| 04 | Leads | [04-leads.md](./04-leads.md) | `/app/leads` |
| 05 | Campaigns | [05-campaigns.md](./05-campaigns.md) | `/app/campaigns` |
| 06 | Live Wallboard | [06-live.md](./06-live.md) | `/app/live` |
| 07 | Callbacks | [07-callbacks.md](./07-callbacks.md) | `/app/callbacks` |
| 08 | Recordings | [08-recordings.md](./08-recordings.md) | `/app/recordings` |
| 09 | Sales | [09-sales.md](./09-sales.md) | `/app/sales` |
| 10 | Reports | [10-reports.md](./10-reports.md) | `/app/reports` |
| 11 | Compliance | [11-compliance.md](./11-compliance.md) | `/app/compliance` |
| 12 | Numbers | [12-numbers.md](./12-numbers.md) | `/app/numbers` |
| 13 | Billing | [13-billing.md](./13-billing.md) | `/app/billing` |
| 14 | Settings | [14-settings.md](./14-settings.md) | `/app/settings` |
| 15 | Users | [15-users.md](./15-users.md) | `/app/users` |
| 16 | Scripts | [16-scripts.md](./16-scripts.md) | `/app/scripts` |
| 17 | Integrations | [17-integrations.md](./17-integrations.md) | `/app/admin/integrations` |
| 18 | Platform | [18-platform.md](./18-platform.md) | `/platform` |
| 19 | Auth | [19-auth.md](./19-auth.md) | `/login`, `/signup` |

## Related docs

- [KNOWN_ISSUES_PREVENTION.md](../KNOWN_ISSUES_PREVENTION.md) — lessons from VICIdial/Asterisk/FreePBX
- [MOBILE_BUTTON_AUDIT.md](../MOBILE_BUTTON_AUDIT.md) — mobile QA checklist
- [ARCHITECTURE.md](../ARCHITECTURE.md) — system overview

## i18n

All UI strings live in `apps/web/src/i18n/messages/` (en, fr, sq) plus `partials/module-pages.ts` for module-specific keys merged at runtime via `catalog.ts`.
