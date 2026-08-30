# Live Wallboard

## Purpose

The Live module provides a real-time operations wallboard for supervisors and admins. It displays each agent's current status, active campaign, connected lead, call start time, and duration. Summary tiles show aggregate counts (available, on call, break, offline) for floor management during peak hours.

## Route path

`/app/live`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/live/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/live/live-client.tsx` | Wallboard table and summary stats |
| `apps/web/src/app/app/live/live.module.css` | Agent row, status pills, summary grid |
| `apps/web/src/components/module-page.module.css` | Shared page layout |

## Features

- Summary stat cards (total agents, available, on call, break, offline)
- Live agent table with status color dots
- Status pills (available, on_call, break, dialing, paused, offline)
- Current campaign and lead name per agent
- Call start timestamp and live duration counter
- Auto-refresh simulation (interval-based in demo)
- Disposition column for completed calls

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `ops.live.view` |
| `SUPERVISOR` | Yes | `ops.live.view` |
| `PLATFORM_SUPER_ADMIN` | Yes | `ops.live.view` |
| `AGENT` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Static `DEMO_WALLBOARD` agent array. Durations increment client-side via `useEffect` timer. |
| **Real** | Same static data today. No WebSocket or SSE subscription to agent state events yet. |

## Mobile responsiveness

- `live.module.css` enables horizontal scroll on the agent table below 960px.
- Summary cards reflow to 2-column grid on tablets, single column on phones.

## Known limitations

- Not truly real-time; no WebSocket push from telephony layer.
- Cannot force logout, listen, or barge from wallboard.
- Cross-tenant view not available for platform admin (tenant-scoped demo only).
- Duration timers may drift on backgrounded mobile tabs.

## API endpoints used

None (client-side demo data only).
