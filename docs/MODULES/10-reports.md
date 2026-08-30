# Reports

## Purpose

Reports provides analytics and scheduled report delivery for call-center performance. Tenant admins and supervisors browse report types (agent performance, campaign outcomes, lead funnel, revenue, callbacks, talk time, compliance), set date ranges, and view tabular summaries. Scheduled email reports show last-sent and next-due metadata.

## Route path

`/app/reports`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/reports/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/reports/reports-client.tsx` | Report catalog, date picker, drill-down views |
| `apps/web/src/components/module-page.module.css` | Shared card grid and table styles |

## Features

- Eight report type cards with descriptions
- Date range picker (from / to)
- Agent Performance drill-down with sortable table
- Scheduled reports table (frequency, recipients, last sent, next due, status)
- Export button placeholder
- Back navigation from drill-down to catalog

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `reports.tenant` |
| `SUPERVISOR` | Yes | `reports.tenant` |
| `PLATFORM_SUPER_ADMIN` | Yes | `platform.reports.cross_tenant` (cross-tenant not in UI) |
| `AGENT` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Static `AGENT_DATA` and scheduled report rows. Date picker filters UI only (no re-query). |
| **Real** | No report generation API connected. `@atlascall/billing` usage ledger could feed revenue reports when wired. |

## Mobile responsiveness

- Report card grid collapses to single column via `module-page.module.css` (900px breakpoint).
- Scheduled reports table uses horizontal scroll.
- Date inputs stack vertically on phones.

## Known limitations

- No PDF/CSV export implementation.
- Scheduled reports are display-only; no cron/email dispatch.
- Compliance report does not pull live block counts from API.
- Cross-tenant reports for platform admin not implemented.

## API endpoints used

None in current UI.
