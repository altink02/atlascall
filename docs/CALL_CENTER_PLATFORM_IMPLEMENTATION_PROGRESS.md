# Call-Center Platform Implementation Progress

**Spec:** [`CALL_CENTER_PLATFORM_MASTER_PROMPT.md`](./CALL_CENTER_PLATFORM_MASTER_PROMPT.md)  
**Audit:** [`CALL_CENTER_PLATFORM_GAP_AUDIT.md`](./CALL_CENTER_PLATFORM_GAP_AUDIT.md)

## Status legend

- `[ ]` not started
- `[~]` in progress / partial
- `[x]` done end-to-end (API + auth + UI where applicable + tests for critical paths)

## P0 — critical

| Item | Status | Notes |
|------|--------|-------|
| Architecture audit + docs | [x] | |
| Org/customer fields + status | [x] | |
| Global Admin customer CRUD | [x] | Create tenant + wallet + plan + admin account |
| Create Admin / Agent / Supervisor | [x] | Platform + Users UI; server quotas |
| Roles/permissions | [x] | |
| Tenant isolation | [x] | |
| Plan + quotas + overrides | [x] | UI on Platform Clients |
| Wallet + ledger + top-up UI | [x] | |
| Pay-per-use + CDR charge | [x] | Package minutes first, then wallet |
| Call pre-authorization | [x] | |
| Audit log | [x] | |
| Seed accounts | [x] | Platform/tenant/supervisor/agent + wallet + FR package |

## P1 — important

| Item | Status | Notes |
|------|--------|-------|
| Tenant billing page (wallet/quotas/txns/packages) | [x] | `/app/billing` |
| Platform dashboard KPIs | [x] | `/platform` Overview tab |
| Rates admin API + UI | [x] | `/rates` + Platform Rates tab |
| Package minutes grant + consume | [x] | |
| Quota override UI | [x] | Platform Clients |
| Force logout | [x] | `POST /platform/users/:id/force-logout` |
| DNC enforce on outbound | [x] | Suppression check + `CALL_BLOCKED_DNC` audit |
| API keys create/list/revoke | [x] | `/api-keys` + Settings → Developer |
| Webhooks + delivery log | [x] | `/webhooks/*`; dispatch on call/wallet/low_balance |
| Low-balance / quota notifications | [x] | In-app + webhook `low_balance` |
| CDR CSV export | [x] | `GET /reports/export/calls.csv` + Reports UI |
| Campaign polish | [x] | Agent/supervisor assignment scope; calling hours; no fake predictive |
| Teams UX polish | [x] | Member picker, edit/delete; supervisors can list users for picker |
| Trunk → tenant assign | [x] | Platform Providers assign + dial ownership check; tenant can PUT integrations |
| Caller ID manage UI | [x] | `/app/numbers` Caller IDs panel; campaign dial passes CLI |
| Per-user SIP + Caller ID | [x] | `UserTelephonyAssignment`; Users edit; free dial resolves assignment |
| Wallet txn CSV | [x] | `GET /wallet/:orgId/transactions.csv` + Billing export |
| Daily/monthly spend limits | [x] | Org fields + reserve/pre-auth enforce; Platform Clients form |
| Sales honesty (no fake live data) | [x] | Live mode empty until Sales API exists |
| Sales CRM API | [x] | Products + deals CRUD; stage move; feature flag `sales_crm`; Sales UI live |
| Invoices | [x] | Moved to P2 (statements from wallet); done |

## P2 — next

| Item | Status | Notes |
|------|--------|-------|
| Feature flags | [x] | `FeatureFlag` + org overrides; Platform Flags tab; gates api_keys / webhooks / bulk_lead_import |
| Support impersonation | [x] | 20m access JWT + `impersonatorId`; no refresh; banner + exit; blocks wallet/API-key mutations |
| Leads CSV export | [x] | `GET /leads/export.csv` + Leads UI export |
| Vouchers | [x] | Issue/disable on Platform; redeem on `/app/billing` → wallet BONUS ledger |
| Invoices | [x] | Period statements from wallet usage + plan fee; mark paid/void; tenant list |
| API key request auth | [x] | Bearer `ak_live_*` in JwtAuthGuard; read/write scopes; lastUsedAt |
| Reseller hierarchy | [x] | `OrgKind` + `parentOrganizationId`; platform create/promote/assign parent; resellers cannot nest |
| Agent break codes | [x] | Spec pause reasons enforced on `PATCH dialer/presence`; dial blocked when offline/paused |
| Billing margin report | [x] | `reports/summary.margin` from CDR sell/buy; Reports → Margin & usage charges |
| VIEWER role | [x] | Reports-only RBAC + create in Users/Platform; seats quota applies |
| Team delegated quotas | [x] | `Team.maxAgents`; sum capped by org agent quota; add-member enforced |
| Notification preferences | [x] | Server `NotificationPreference`; Settings UI; create gated by prefs |
| Background job queue | [x] | `BackgroundJob` + worker polls webhook retries (no Redis required) |
| Live DID adapters (Twilio/Telnyx) | [x] | `createNumberProvider`; purchase persists `DidNumber`; quota `assertCanAssignDid` |
| OVH Telecom DID adapter | [x] | Signed OVH API; public zones/specificNumbers search; claim/order with payment URL honesty |
| Wholesale / manual DID attach | [x] | `POST /numbers/attach`; E.164 normalize; Prisma + `DID_ATTACHED` audit; Numbers UI |
| Audit CSV export | [x] | `GET /audit/export.csv`; Platform Audit tab export |
| Org suspend enforcement | [x] | Shared `assertOrgOperable*`; login/refresh/JWT/API keys/wallet/dial blocked |
| Suspend force-logout | [x] | On suspend transition: clear refresh hashes + revoke org API keys |
| Recording retention purge | [x] | 90-day default; `retainedUntil` index; worker purge; stream/get reject expired |
| Per-tenant recording retention | [x] | `Organization.recordingRetentionDays`; Settings → Company; purge uses org days |
| SMTP email + password reset | [x] | nodemailer `EmailService`; `email.smtp` live; forgot/reset password; low-balance email |
| Email user invites | [x] | `inviteByEmail` create + resend-invite; set-password link (72h); SMTP required |
| Sales CRM (deals + products) | [x] | `/sales` API + UI; tenant-scoped via lead org; `sales_crm` flag |
| Demo dial readiness | [x] | Seed/repair CLI+DID; campaign accepts callerId OR DID; 24/7 demo schedule |
| Stripe wallet top-up | [x] | `POST /billing/wallet-topup` Checkout payment; webhook credits ledger; Billing UI amounts; honest `STRIPE_NOT_CONFIGURED` |
| Advanced analytics (reports) | [x] | Live dispositions/funnel/callbacks/compliance/talk-time; agent CSV export; no fake scheduled digests in live |
| Manual billing approval | [x] | Stripe/bank pay → `awaiting_approval`; Platform → Billing queue Approve credits wallet / activates plan |
| Platform maintenance mode | [x] | `PlatformSetting`; blocks tenant login/refresh/API keys; platform Settings tab; public `/auth/status` |

## Seed accounts (created by `runSeed`)

| Role | Email | Password env / default |
|------|-------|-------------------------|
| Platform admin | `admin@atlascall.io` | `SEED_PLATFORM_PASSWORD` / `AtlasAdmin2026!` |
| Tenant admin | `tenant@demo-atlascall.io` | `SEED_TENANT_PASSWORD` / `TenantAdmin2026!` |
| Supervisor | `supervisor@demo-atlascall.io` | `SEED_SUPERVISOR_PASSWORD` / `Supervisor2026!` |
| Agent | `agent@demo-atlascall.io` | `SEED_AGENT_PASSWORD` / `AgentUser2026!` |

Also `*.local` aliases. Demo org: €100 wallet + 1000 FR package minutes + growth plan.

## How to verify

1. `pnpm --filter @atlascall/api exec prisma migrate deploy`
2. Restart API / run seed
3. Login platform → Dashboard / Clients / Users / Rates
4. Create customer + admin → create agents → top up → grant package
5. Tenant `/app/billing` shows wallet, quotas, transactions + CSV export
6. Outbound call blocks on insufficient balance / spend limit with clear error
7. Settings → Developer: create API key + webhook; Reports → Export CDR CSV
8. Outbound to a suppressed number returns DNC block
9. Numbers → Caller IDs: add CLI; Platform Providers: assign trunk
10. Platform Flags tab: toggle features; Users → Support login → banner → Exit support mode
11. Leads → Export CSV (server-scoped)
12. Platform Vouchers / Invoices; Billing → Redeem voucher + invoice list
13. External API: `Authorization: Bearer ak_live_…` (scopes: `read` / `write`)
14. Platform Clients: create reseller / assign parent; Agent pause uses break codes; dial blocked when paused
15. Reports → Margin & usage charges; create VIEWER users on Users / Platform
16. Settings → Notifications prefs; run `pnpm --filter @atlascall/worker run dev` for webhook retries
17. Integrations → Telnyx/Twilio/OVH numbers: save keys + enable → Numbers catalog; OVH unpaid orders return payment URL (no fake assign)
18. Numbers → Attach number (wholesale E.164); Platform Audit → Export audit CSV
19. Suspend a client → sessions + API keys revoked; login/dial/wallet blocked; unsuspend restores after re-login
20. Worker purge: expired recordings removed after retention days (`pnpm --filter @atlascall/worker run dev`)
21. Integrations → SMTP enable → Forgot password / reset link; Settings → Company → retention days
22. Users → Email invite (set-password link) or resend invite on invited rows
23. Sales → add product / new sale from lead / drag stage (flag `sales_crm`)
24. Billing → Wallet top-up (€25–€500) when Stripe configured; balance only after webhook
25. Reports → live outcomes / funnel / callbacks / compliance (no fake scheduled digests in live)
26. Platform → Settings → maintenance mode (tenants locked out; platform admin can disable)
27. Users → Edit → assign SIP trunk + Caller ID; Agent desktop shows dial defaults; free dial uses assignment then org defaults

## Decisions

1. Keep existing role codes; GLOBAL = `PLATFORM_SUPER_ADMIN`
2. Money: cents wallet; milli-cents/min rates
3. Migrations: `…wallet_quotas` … `…notification_prefs_jobs`, `…recording_retained_until_idx`, `…retention_password_reset`
4. Webhook `secretHash` column stores the live HMAC signing secret (shown once)
5. Sales CRM stays empty in live mode until a real sales API ships (no fake deals)
6. Impersonation: short TTL, audited, never silent; `assertNotImpersonating` on dangerous mutations
7. Invoices are statements only — wallet ledger remains money source of truth (no fake Stripe settlement)
8. Reseller parents must be `orgKind=reseller`; resellers cannot have parents
9. VIEWER is read-only (reports/live/calls/recordings/billing view); no dial or mutate perms
10. Team `maxAgents` sum cannot exceed org agent quota; org create-user quota still authoritative
11. Notification prefs are server-enforced; failed webhooks enqueue DB jobs for worker retry
12. DID purchase: live Twilio/Telnyx when Integrations secrets enabled; Prisma is assigned inventory SoT; mock only when demos allowed
13. Wholesale attach adds owned DIDs without carrier purchase APIs; mobile FR kinds stay CLI-restricted
14. Audit CSV is scoped (platform-wide vs tenant users) and capped at 5000 rows
15. Org operable = not `manualSuspend` and status not `suspended`/`archived` (synced on platform update)
16. Recording retention default is 90 days; worker purges expired rows + demo audio files
17. OVH purchase never fakes assignment — unpaid orders return `OVH_ORDER_PAYMENT_REQUIRED` with checkout URL; re-purchase claims after payment
18. Suspending an org revokes refresh tokens and active API keys (`ORG_ACCESS_REVOKED` audit)
19. SMTP must be configured for password-reset email — never fake delivery (`EMAIL_NOT_CONFIGURED`)
20. Recording retention is per-tenant (`recordingRetentionDays`, default 90); purge honors org days when `retainedUntil` is null
21. User email invite never emails plaintext passwords — set-password token only; fails with `EMAIL_NOT_CONFIGURED` if SMTP off
22. Sales deals are tenant-scoped through `Lead.organizationId`; no fake pipeline in live mode
23. Stripe wallet top-up never credits without a verified `checkout.session.completed` (idempotent by session id); no fake money when Stripe unset
24. Live reports never invent scheduled digests or disposition charts — empty ranges stay empty; demo cards are demo-only
25. Paid Stripe/bank top-ups and plan checkouts never auto-credit or auto-activate — platform Billing queue must Approve
25. Maintenance mode is server-enforced (`MAINTENANCE_MODE`); only `PLATFORM_SUPER_ADMIN` may authenticate while it is on
