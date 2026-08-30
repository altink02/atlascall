# Campaigns

## Purpose

Campaigns configure outbound dialing programs: dial mode, schedule windows, lead lists, caller ID (DID), pacing rules, and lifecycle state (draft through completed). Supervisors and tenant admins create, pause, and monitor campaigns that feed the Autodialer and Agent Desktop queues.

## Route path

`/app/campaigns`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/campaigns/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/campaigns/campaigns-client.tsx` | Campaign list, detail drawer, create/edit forms |
| `apps/web/src/app/app/campaigns/campaigns.module.css` | Campaign cards, schedule grid, modals |
| `apps/web/src/demo/seed.ts` | `DEMO_CAMPAIGNS` |

## Features

- Campaign list with state badges (draft, testing, ready, running, paused, stopped, completed)
- Filter by state
- Create / edit campaign modal with:
  - Name, description, dial mode (manual, preview, progressive, predictive, autodial)
  - Calling schedule (day-of-week time windows)
  - Lead list assignment
  - Outbound caller ID (DID) picker
  - Max attempts and retry interval
- Start / pause / stop controls
- Performance stats (leads, answered, connect rate)
- Predictive mode regulatory warning banner
- Campaign detail side panel

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `tenant.campaigns.manage` |
| `SUPERVISOR` | Yes | — (view/manage via UI; no explicit permission in RBAC) |
| `AGENT` | No | — |
| `PLATFORM_SUPER_ADMIN` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Campaigns loaded from `DEMO_CAMPAIGNS` plus static extras. State changes update local React state only. |
| **Real** | Campaign CRUD API planned; UI not yet connected. Server-side campaign state indexed by `organizationId, state` in Prisma. |

## Mobile responsiveness

- `campaigns.module.css` breakpoints at 860px, 640px, and 560px.
- Schedule grid collapses to single-column on narrow screens.
- Campaign cards stack; detail drawer becomes full-screen overlay.

## Known limitations

- No live sync with running dialer engine.
- Predictive pacing algorithm not implemented.
- Campaign-to-lead assignment is UI-only in demo.
- Calling-hours enforcement happens server-side in compliance package, not in this UI.

## API endpoints used

None in current UI. Planned backend campaign endpoints align with Prisma `Campaign` model.
