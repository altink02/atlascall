# Integrations (supplier plug-in panel)

**Goal:** Configure Telnyx / OVH / Twilio / Asterisk / Stripe / SMTP / EspoCRM from the admin UI. Paste API keys later — no code change required for storing config.

## Admin UI

`/app/admin/integrations`

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/integrations/catalog` | Field definitions for all suppliers |
| GET | `/admin/integrations` | Public configs (secrets masked) |
| PUT | `/admin/integrations/:id` | Save settings + optional secrets |
| POST | `/admin/integrations/:id/test` | Validate / probe |

Secrets are **never** returned after save. Leave password fields blank to keep existing values.

## Status values

| Status | Meaning |
| --- | --- |
| `ready_mock` | Demo provider active (no keys) |
| `not_configured` | Missing required fields/secrets |
| `configured` | Credentials stored (live adapter may still be pending) |
| `disabled` | Toggled off |
| `error` | Last test failed |

## Adding a real supplier later

1. Admin already saved keys via UI.
2. Implement adapter in `packages/numbers` or `packages/telephony` (or billing).
3. Set `adapterImplemented: true` on the catalog entry.
4. Wire `IntegrationStore.revealSecret()` inside the adapter factory.
5. Tests: mock remains default for CI.

## Storage

- Foundation: `apps/api/data/integrations.json` (gitignored)
- Prisma model `IntegrationConfig` ready for Postgres migration
- Pepper: `INTEGRATION_SECRETS_PEPPER` or `SESSION_SECRET`

Production hardening (Phase 21): libsodium/KMS, RBAC on these routes, audit log on every secret write.
