# Billing

## Purpose

The Billing module shows subscription plan options, current entitlements, and usage against included limits (seats, DIDs, minutes). Tenant admins review trial status and whether outbound dialing is enabled for their plan. It integrates with `@atlascall/billing` for plan catalog and entitlement evaluation.

## Route path

`/app/billing`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/billing/page.tsx` | Server-rendered billing page |
| `apps/web/src/components/module-page.module.css` | Hero and layout styles |
| `apps/web/src/app/app/app.module.css` | Plan metric cards |
| `packages/billing/src/index.ts` | `DEFAULT_PLANS`, `evaluateEntitlements` |

## Features

- Current plan and trial status headline
- Dialing enabled/disabled indicator from entitlements
- Plan comparison cards (Starter, Growth, Scale — Enterprise hidden)
- Per-plan pricing, included seats, DIDs, and minutes
- Stripe integration note (configuration status)

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `tenant.billing.view` |
| `PLATFORM_SUPER_ADMIN` | Yes | `platform.billing.manage` |
| `SUPERVISOR` | No | — |
| `AGENT` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Entitlements computed server-side with hard-coded `org_demo` / `growth` / `trialing` inputs. |
| **Real** | Same server-side evaluation today. Stripe checkout and webhook sync not yet exposed in UI. Usage counters (`seatsUsed`, `didsUsed`, `minutesUsed`) static at zero. |

## Mobile responsiveness

- Plan cards stack vertically via shared `app.module.css` metrics grid.
- Hero section text wraps; no horizontal overflow.

## Known limitations

- No Stripe Customer Portal link or self-serve upgrade flow in UI.
- Usage meters do not reflect live `UsageLedgerEntry` data.
- Enterprise plan omitted from comparison grid.
- Past-due / suspension states not visually distinguished.

## API endpoints used

Server-side (direct to API base, not via browser):

- `GET /billing/plans` — plan catalog (available; page uses package directly today)
- `GET /billing/entitlements/demo` — demo entitlements snapshot

Usage ledger writes use idempotency keys in Prisma (`UsageLedgerEntry.idempotencyKey` unique).
