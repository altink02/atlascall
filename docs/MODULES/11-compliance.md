# Compliance

## Purpose

The Compliance module centralizes outbound regulatory controls: Do-Not-Call (suppression) lists, consent tracking, and configurable compliance rules. Tenant admins and platform operators manage DNC entries, import/export suppression files, review consent coverage metrics, and configure fail-closed dialing rules aligned with `@atlascall/compliance`.

## Route path

`/app/compliance`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/compliance/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/compliance/compliance-client.tsx` | DNC, consent, and rules tabs |
| `apps/web/src/app/app/compliance/compliance.module.css` | Stats, tabs, form styles |
| `apps/web/src/app/app/leads/leads.module.css` | Shared container styles |
| `packages/compliance/src/eligibility.ts` | Server-side fail-closed eligibility gate |

## Features

- Summary stats (DNC entries, consent coverage, compliance blocks, last import)
- **Suppression List tab**: searchable DNC table, add entry form, CSV import/export
- **Consent Tracking tab**: consent records with status, evidence, expiry
- **Compliance Rules tab**: calling hours, max attempts, consent requirements, country allowlist
- Permanent vs time-limited suppression entries
- Export suppression list as CSV (client-generated)

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `tenant.settings.manage` (compliance config) |
| `PLATFORM_SUPER_ADMIN` | Yes | Full platform access |
| `SUPERVISOR` | No | — |
| `AGENT` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Static DNC list and consent stats. Add/export operate on client state only. |
| **Real** | `evaluateOutboundEligibility()` enforces fail-closed blocks on API dial path. Suppression model indexed by `organizationId, permanent, expiresAt`. UI not yet synced with live compliance store. |

## Mobile responsiveness

- `compliance.module.css` reflows stat cards and tab bar on narrow screens.
- DNC table scrolls horizontally.
- Add-entry form stacks fields vertically below 640px.

## Known limitations

- UI changes do not affect server-side eligibility until API integration completes.
- Country allowlist currently FR-only in eligibility stub.
- No audit log viewer for compliance block events.
- Bulk DNC import validation is client-side only in demo.

## API endpoints used

None in current UI. Eligibility enforced server-side on:

- `POST /calls/dial` (via `CallsService` + `@atlascall/compliance`)
