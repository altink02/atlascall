# Callbacks

## Purpose

The Callbacks module helps agents manage scheduled follow-up calls. It lists callbacks by status (due, scheduled, completed, missed), shows lead and campaign context, and provides a quick link to the Agent Desktop to start calling. It reduces missed follow-ups after dispositions like "callback requested."

## Route path

`/app/callbacks`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/callbacks/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/callbacks/callbacks-client.tsx` | Callback list, tabs, summary |
| `apps/web/src/app/app/callbacks/callbacks.module.css` | Callback cards and tab styles |

## Features

- Tab filters: All, Due, Scheduled, Completed, Missed
- Summary count badges per tab
- Callback cards with lead name, company, phone, agent, timezone
- Scheduled datetime with locale formatting
- Reason and notes fields
- Campaign name tag
- "Start calling" link to Agent Desktop
- Due detection (scheduled time ≤ now)

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `AGENT` | Yes | `agent.callbacks.own` |
| `TENANT_ADMIN` | No | `agent.callbacks.own` (granted) |
| `SUPERVISOR` | No | — |
| `PLATFORM_SUPER_ADMIN` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Static `DEMO_CALLBACKS` array. Tab counts computed client-side. |
| **Real** | Callback records exist in Prisma (`Callback` model with indexes on `agentId, status` and `scheduledAt`). UI not yet wired to API. |

## Mobile responsiveness

- `callbacks.module.css` stacks summary row and callback cards vertically.
- Tab bar scrolls horizontally on narrow screens.
- Primary CTA remains visible above the fold.

## Known limitations

- Agents cannot reschedule or cancel callbacks from this UI.
- No calendar/ICS export.
- Supervisor cannot view all agents' callbacks (agent-scoped nav only).
- Timezone display is fixed to `Europe/Paris` in demo data.

## API endpoints used

None in current UI. Backend model supports callback CRUD (not yet exposed as dedicated REST routes in web proxy).
