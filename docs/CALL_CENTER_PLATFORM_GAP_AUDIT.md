# Call-Center Platform Gap Audit

**Date:** 2026-09-05  
**Stack:** pnpm monorepo · Next.js 16 (`apps/web`) · NestJS 11 + Fastify (`apps/api`) · Prisma 6 + PostgreSQL · packages `{rbac,billing,telephony,integrations,numbers,compliance,types,config}`  
**Spec:** [`CALL_CENTER_PLATFORM_MASTER_PROMPT.md`](./CALL_CENTER_PLATFORM_MASTER_PROMPT.md)

## Capability matrix

| Area | Existing | Missing | Broken | Security risk | Business impact | Proposed fix | Priority | Files/modules affected |
|------|----------|---------|--------|---------------|-----------------|--------------|----------|------------------------|
| Tenancy / orgs | `Organization`, platform CRUD, signup + approve | Org status enum, legal name, currency, billing mode, notes, suspension reason | Call/Campaign `organizationId` lacks Prisma FK | Cross-tenant if queries omit org filter | Cannot operate as multi-tenant SaaS cleanly | Extend Organization; add FKs where safe; status lifecycle | P0 | `schema.prisma`, `platform.service.ts`, `org-scope.ts` |
| Global Admin customers UI | Platform console Clients tab + create tenant | Full customer profile, top-up, quotas, plan assign, archive | — | Low | Cannot sell/configure customers | Enrich org model + platform UI workflows | P0 | `platform-console.tsx`, `platform.*` |
| User management | `POST/PATCH /users`, platform list/update/reset-password | Dedicated Create Admin/Agent/Manager buttons with clear UX; delete/force-logout; search filters on platform users | Invite is password-create, not email invite | Tenant admin cannot create TENANT_ADMIN (OK); platform can | Operators cannot find create workflows | Wire quota-checked create; improve Users + Platform Users UI | P0 | `users.service.ts`, `users-client.tsx`, `platform-console.tsx` |
| Roles / permissions | Code matrix `@atlascall/rbac` + guards | DB-editable roles; CUSTOMER_OWNER vs ADMIN split; VIEWER | — | Medium if new endpoints skip guards | Fine-grained control incomplete | Keep code RBAC; map GLOBAL→`PLATFORM_SUPER_ADMIN`; add billing perms | P0 | `packages/rbac`, guards |
| Plans / quotas | `Plan`, `Subscription`, seat/DID/minute entitlements | Configurable admin/agent/campaign/concurrency limits; overrides; unlimited mode | Seed prices ≠ `DEFAULT_PLANS` | Client could bypass if only UI-gated | Cannot sell Plan A/B/C limits | Extend Plan + `TenantQuotaOverride`; central `EntitlementService` | P0 | `schema`, `packages/billing`, `billing.service.ts` |
| Wallet / ledger | `UsageLedgerEntry` model (unused) | Wallet, immutable txn ledger, top-up/debit UI | — | High if balance mutated without ledger | Cannot prepaid bill | `Wallet` + `WalletTransaction`; never mutate balance alone | P0 | new `wallet` module, schema |
| Pay-per-use / rates | — | Rate cards, prefix match, markup, CDR charge | — | Calls free / uncapped spend | Core monetization missing | `DestinationRate` + rating service; charge on hangup | P0 | schema, `rates`, telephony/dialer |
| Call pre-auth | `evaluateEntitlements` dial gate; unused `MinuteReservation` | Wallet reserve, concurrency, caller-ID, route checks before INVITE | — | Billable calls with $0 balance | Loss / abuse | `canStartCall` in entitlement service; block with clear error | P0 | `telephony.service.ts`, dialer |
| CDR ↔ charge | Call CDR fields; `minutesUsed++` | customerCharge, providerCost, rateRuleId, wallet txn link | Double-charge risk without idempotency | Financial integrity | Incomplete billing | Call charge fields + idempotent finalize | P0 | `Call` model, billing/wallet |
| Audit log | `AuditLog` + sparse writers + platform UI | `organizationId`; writers on users/wallet/plans/calls | — | Weak forensics | Compliance gap | Add orgId; audit financial + user ops | P0 | `audit.service.ts`, writers |
| Campaigns | Full CRUD API + UI | Predictive only if telephony supports (do not fake) | — | Scoping bugs | Ops | Harden assignments; P1 polish | P1 | `campaigns.*` |
| Agents | Via users API as `AGENT` | Agent states, break codes, force logout | — | Low | Incomplete CC ops | Extend presence; P1 | dialer, users |
| Teams | `Team`/`TeamMember` API | Delegated team quotas | — | Low | Reseller later | P1/P2 | teams |
| Numbers / Caller IDs | CallerId CRUD; DidNumber inventory | Numbers always mock provider | Mock purchase in “real” | Spoofing if caller ID not validated | Cannot sell DIDs | Keep CallerId auth; real DID adapters P1 | numbers, caller-ids |
| Providers / trunks | IntegrationConfig + telephony registry (CommPeak/Twilio/mock) | Trunk→tenant allocation UI, cost model | SIP secrets must stay server-side | Credential leak if exposed | Infra OK for P0 | P1 trunk admin | integrations, telephony |
| Rate cards | — | All | — | High | Monetization | P0 minimal rate table | rates |
| Package minutes | Subscription.minutesIncluded | Package counters with destination scope | Minutes only on subscription counter | — | Hybrid billing | P1 after wallet | billing |
| Dashboards | `/app`, live wallboard, platform tabs | Revenue/wallet/low-balance KPIs | Demo KPI fallbacks | Low | Operator blindness | Wire real aggregates P1 | reports, platform |
| Reports | `/reports/summary` + CDR CSV export | Billing/margin reports | Demo mode fakes | Cross-tenant if mis-scoped | Ops | P1 | reports |
| DNC / compliance | Suppression + compliance module; outbound DNC block | Full DNC framework UI | — | Legal | France compliance | P1 polish | compliance |
| API keys / webhooks | Tenant API keys + webhook endpoints/dispatch | API key request auth middleware | — | Medium | Integrations | P2 harden auth | `api-keys`, `webhooks` |
| Invoices / payments | Stripe checkout partial | Invoice model; payment provider abstraction | Stripe flagged not fully implemented | Don’t fake money movement | Manual top-up first | P0 manual; P2 Stripe | wallet, billing |
| Sales | Prisma Sale/Product | No sales API; UI demo data | Fake data in real mode risk | Low | Sales module dead | P1 or hide | sales |
| Worker | Scaffold | Queues for CDR/billing | — | — | Scale | P1 | `apps/worker` |
| Feature flags | Plan features bools | Global/plan/tenant flags | — | Low | Product control | P1 | billing/settings |
| Impersonation | — | Support login | — | High if done wrong | Support | P2 | auth |
| Notifications | Notification model + API; low-balance + quota_warning | Preference UX polish | — | Low | Ops | Done for P1 alerts | notifications |

## Role mapping (keep codes, document aliases)

| Spec role | Existing `UserRole` |
|-----------|---------------------|
| GLOBAL_ADMIN | `PLATFORM_SUPER_ADMIN` |
| CUSTOMER_OWNER / CUSTOMER_ADMIN | `TENANT_ADMIN` (same code for P0; split later if needed) |
| SUPERVISOR / MANAGER | `SUPERVISOR` |
| AGENT | `AGENT` |
| VIEWER | Not yet — add when needed |

## Highest-impact gaps (P0 order)

1. Configurable quotas + server enforcement on user/campaign create  
2. Wallet + immutable ledger + Global Admin top-up/deduct UI  
3. Rate card + pay-per-use charge linked to CDR  
4. Call pre-authorization (balance + entitlements)  
5. Complete Global Admin create-customer / create-admin / create-agent workflows  
6. Audit coverage for financial + user mutations  

## Explicit non-goals for this pass

- Do not claim predictive dialing beyond current telephony capability  
- Do not wire real payment-provider money movement beyond existing Stripe stubs  
- Do not expose SIP passwords to the browser  
- Do not replace Nest/Next/Prisma stack
