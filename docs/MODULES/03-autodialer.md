# Autodialer

## Purpose

The Autodialer module lets agents run outbound dialing sessions against a lead queue tied to a campaign. It shows queue depth, dial mode selection, live call status, connected lead details, and disposition handling. It demonstrates progressive/preview dialing UX without requiring a live SIP trunk in demo mode.

## Route path

`/app/autodialer`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/autodialer/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/autodialer/autodialer-client.tsx` | Autodialer session UI |
| `apps/web/src/app/app/autodialer/autodialer.module.css` | Layout and status indicators |
| `apps/web/src/components/module-page.module.css` | Shared page primitives |
| `apps/web/src/demo/seed.ts` | `DEMO_LEADS`, `DEMO_CAMPAIGNS` |

## Features

- Campaign banner with dial mode badge
- Queue size, calls attempted, connected, and failed counters
- Dial mode selector (preview, progressive, predictive — UI only)
- Start queue / hangup / disposition actions
- Simulated dial state machine (queued → dialing → ringing → connected)
- Connected lead card with phone and company
- Call timer during connected state
- Session stats summary

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `agent.autodial` |
| `AGENT` | Yes | `agent.autodial` |
| `SUPERVISOR` | No | — |
| `PLATFORM_SUPER_ADMIN` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Cycles through `DEMO_LEADS` with timed state transitions. No actual outbound calls. Compliance gate not invoked in UI. |
| **Real** | Same simulated UI. Backend `CallsService.dial()` performs compliance-eligible outbound via telephony provider with idempotency keys, but autodialer UI does not call it yet. |

## Mobile responsiveness

- `autodialer.module.css` and `module-page.module.css` stack stats row and controls vertically below 900px.
- Primary action buttons span full width on mobile.

## Known limitations

- Dial mode changes are cosmetic; no backend campaign mode sync.
- No multi-agent predictive pacing engine.
- Compliance eligibility (`evaluateOutboundEligibility`) runs server-side on API dial only.
- Queue does not persist across page reloads.

## API endpoints used

Backend (not yet consumed by UI):

- `POST /calls/dial`
- `POST /calls/hangup`
