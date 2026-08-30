# Phone Numbers (DIDs)

## Purpose

The Numbers module manages outbound caller IDs (DIDs) for campaigns. Tenant admins browse a provider catalog, purchase and assign numbers to the organization, release unused DIDs, and review provider readiness. Platform admins can manage numbers globally across tenants.

## Route path

`/app/numbers`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/numbers/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/numbers/numbers-client.tsx` | Catalog, assigned list, purchase/release |
| `apps/web/src/app/app/numbers/numbers.module.css` | Tab layout, number cards, provider badges |
| `packages/numbers/src/index.ts` | CLI validation (`assertOutboundCliAllowed`) |

## Features

- **My Numbers** tab: assigned DIDs with status, provider, monthly price, demo badge
- **Catalog** tab: searchable available numbers by country (default FR)
- Purchase number flow with provider selection
- Release number action with confirmation
- Provider readiness panel (adapter status, enabled, detail)
- Number porting request form (UI placeholder)
- Search/filter by number fragment

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `tenant.numbers.assign` |
| `PLATFORM_SUPER_ADMIN` | Yes | `platform.numbers.global` |
| `SUPERVISOR` | No | — |
| `AGENT` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Fetches via `/api/proxy/numbers/*` using role cookie (no JWT). May fail if API requires auth; some numbers show `demoPaid` badge. |
| **Real** | Proxy forwards JWT to NestJS API. Purchase validates outbound CLI via `assertOutboundCliAllowed`. DID records persisted in Prisma with org indexes. |

## Mobile responsiveness

- `numbers.module.css` stacks catalog cards and provider panel below 960px.
- Tab bar remains sticky at top on scroll.
- Purchase confirmation uses bottom sheet pattern on mobile.

## Known limitations

- Demo mode may error if API is unreachable or rejects unauthenticated proxy calls.
- Number porting is UI-only; no carrier port workflow backend.
- Only FR catalog exposed by default (`?country=FR`).
- Billing for DID monthly fees not auto-synced on purchase in UI.

## API endpoints used

Via `/api/proxy` (RBAC-checked):

- `GET /numbers/catalog?country=FR&contains=` — browse available DIDs
- `GET /numbers/assigned` — organization's assigned numbers
- `GET /numbers/providers` — provider adapter readiness
- `GET /numbers/health` — telephony number health
- `POST /numbers/purchase` — assign `{ providerNumberId }`
- `POST /numbers/:id/release` — release DID
