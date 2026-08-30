# Agent Desktop

## Purpose

The Agent Desktop is the primary workspace for outbound agents. It combines a softphone-style call control panel, current lead context, expandable campaign script with variable substitution, disposition selection, agent notes, and recent call history. It is designed for single-lead focus during preview and manual dialing workflows.

## Route path

`/app/agent`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/agent/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/agent/agent-client.tsx` | Full agent desktop UI |
| `apps/web/src/app/app/agent/agent.module.css` | Agent layout and call controls |
| `apps/web/src/demo/agent-data.ts` | Demo lead, script, stats, history |
| `apps/web/src/components/script-panel.tsx` | Reusable script panel (if used) |

## Features

- Phone connect/disconnect simulation (WebRTC placeholder)
- Call state machine: idle → dialing → ringing → connected → on hold → ending
- Mute, hold, hangup, and manual dial controls
- Live call timer
- Current lead card (name, company, phone, status, priority)
- Collapsible script sections with `{{variable}}` substitution
- Disposition picker (interested, callback, no answer, DNC, etc.)
- Agent notes textarea
- Today's stats (calls, connects, talk time)
- Call history table with links to callbacks
- Campaign context banner

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `AGENT` | Yes | `agent.desktop` |
| `SUPERVISOR` | Yes | `agent.desktop` |
| `TENANT_ADMIN` | No (uses Autodialer) | `agent.desktop` (granted) |
| `PLATFORM_SUPER_ADMIN` | No | `agent.desktop` (granted) |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Call flow is fully simulated with timeouts. Lead, script, and history load from `@/demo/agent-data`. No carrier or SIP connection. |
| **Real** | UI renders identically. Backend dial/hangup endpoints exist (`POST /calls/dial`, `POST /calls/hangup`) but the agent UI is not yet wired to them. JWT auth required for API calls. |

## Mobile responsiveness

- `agent.module.css` stacks call controls above lead/script panels below 960px.
- Call control buttons remain thumb-reachable; script sections collapse by default on small screens.
- Tables in call history scroll horizontally.

## Known limitations

- No WebRTC/SIP integration in the browser yet; phone status is simulated.
- Dispositions and notes are not persisted to the API.
- Script content is static demo data, not loaded from the Scripts module API.
- Predictive/progressive queue handoff not implemented in this view.

## API endpoints used

Backend (not yet consumed by UI):

- `POST /calls/dial` — requires `agent.autodial` permission
- `POST /calls/hangup` — requires `agent.autodial` permission
- `GET /auth/me` — session context in real mode
