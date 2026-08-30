# Integrations

## Purpose

The Integrations module (platform admin only) configures third-party adapters: SIP trunks, number providers, billing (Stripe), CRM, and email. Admins browse a catalog of integration definitions, enable adapters, enter settings and secrets, and run connection tests before going live.

## Route path

`/app/admin/integrations`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/admin/integrations/page.tsx` | Server page with RBAC redirect |
| `apps/web/src/app/app/admin/integrations/integrations-client.tsx` | Catalog, config form, test runner |
| `apps/web/src/app/app/admin/integrations/integrations.module.css` | Category sidebar, form layout |
| `packages/integrations/src/index.ts` | Integration definitions and adapters |

## Features

- Integration catalog grouped by category (numbers, SIP, billing, CRM, email)
- Search/filter integrations
- Per-integration config form (settings + secret fields)
- Enable/disable toggle
- Connection test with last-test timestamp and result detail
- Adapter implementation status badge
- Documentation links per integration

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `PLATFORM_SUPER_ADMIN` | Yes | `platform.integrations.manage` |
| All other roles | Redirect to `/app` | — |

Server-side guard: `can(role, "platform.integrations.manage")` on page load.

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Proxy calls use role cookie without JWT. API may reject requests if NestJS requires auth. |
| **Real** | Full proxy with JWT. Upsert settings/secrets to integration store. Test endpoint validates adapter connectivity. |

## Mobile responsiveness

- `integrations.module.css` breakpoints at 960px and 520px.
- Category sidebar collapses to horizontal chips on mobile.
- Config form fields stack full-width.

## Known limitations

- Tenant admins cannot access tenant-scoped integrations (platform-only route).
- Secret values are write-only in UI (not displayed after save).
- Some catalog entries may show `adapterImplemented: false`.
- No integration audit log or rollback.

## API endpoints used

Via `/api/proxy` (requires `platform.integrations.manage`):

- `GET /admin/integrations/catalog` — available integration definitions
- `GET /admin/integrations` — configured instances
- `GET /admin/integrations/:id` — single config
- `PUT /admin/integrations/:id` — upsert `{ enabled, settings, secrets? }`
- `POST /admin/integrations/:id/test` — run connectivity test
