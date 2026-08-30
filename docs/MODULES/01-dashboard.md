# Dashboard

## Purpose

The Dashboard is the tenant home screen for AtlasCall. It surfaces at-a-glance operational KPIs (agents online, DIDs in use, minutes consumed, calls today, connect rate, revenue), hourly activity charts, and quick links into the most-used modules. It orients supervisors and admins toward live monitoring while giving agents a landing point before starting their shift.

## Route path

`/app`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/app-client.tsx` | Dashboard UI (stats, charts, module grid) |
| `apps/web/src/app/app/app-client.module.css` | Dashboard layout and responsive grid |
| `apps/web/src/app/app/app.module.css` | Shared metric card styles |
| `apps/web/src/components/app-shell.tsx` | App shell wrapper |
| `apps/web/src/components/app-shell-layout.tsx` | Sidebar navigation |
| `apps/web/src/components/app-shell.module.css` | Shell layout (mobile drawer) |

## Features

- Welcome header with live agent indicator
- Six KPI stat cards (agents, DIDs, minutes, calls, connect rate, revenue)
- Hourly calls and talk-time bar charts (static demo data)
- Module quick-link grid with hover descriptions
- Recent activity feed
- Campaign performance snapshot
- Link to Live wallboard

## Roles / permissions

Visible in sidebar for all roles: `PLATFORM_SUPER_ADMIN`, `TENANT_ADMIN`, `SUPERVISOR`, `AGENT`.

No specific permission gate on the page itself; content is informational.

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | All KPIs, charts, and activity data come from hard-coded values in `app-client.tsx`. Role switcher available in sidebar. |
| **Real** | Same static UI today. User name shown in shell header instead of demo banner. Metrics are not yet wired to live API aggregates. |

## Mobile responsiveness

- App shell collapses sidebar into a slide-out drawer below 960px (`app-shell.module.css`).
- Dashboard stat grid and module cards reflow via `app-client.module.css` media queries.
- Charts use horizontal scroll on narrow viewports.

## Known limitations

- All metrics are static demo values; no live polling or WebSocket updates.
- Revenue and minute usage do not reflect actual billing ledger.
- Platform super-admin dashboard shows the same tenant-scoped demo data.

## API endpoints used

None (client-side demo data only).
