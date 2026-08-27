# Implementation Roadmap

**Product:** AtlasCall  
**Tracks:** Core outbound (SPEC) + Commercial SaaS (`docs/SAAS_PRODUCT.md`)

---

## Phase status legend

- `[ ]` not started  
- `[~]` in progress  
- `[x]` complete (impl + tests + build + docs)

---

## Phase 0 — Research `[x]`

## Phase 1 — Architecture `[x]`

## Phase 2 — Repository + tooling `[~]`

- [x] pnpm monorepo, doctor, CI, env schema
- [x] `apps/api` NestJS health + mock telephony wiring
- [x] `apps/web` commercial landing + app shell
- [x] `apps/worker` scaffold
- [x] `@atlascall/billing` + `@atlascall/numbers` + `@atlascall/types`
- [ ] ESLint flat config + Prettier in CI
- [ ] `pnpm setup` one-command helper

## Phase 3 — Database + migrations `[~]`

- [x] Prisma schema: Organization, Plan, Subscription, DidNumber, UsageLedger
- [x] Prisma: User + roles + CallRecording archive model
- [ ] Migrate against running Postgres
- [ ] Seed plans + demo org + demo users

## Roles & multi-tenant `[~]`

- [x] `@atlascall/rbac` permission matrix + nav-by-role
- [x] Docs: `ROLES_AND_TENANCY.md`
- [x] Demo role switcher (`atlascall_role` cookie)
- [x] Platform console `/platform` — create call-center tenants
- [x] Tenant users page — invite supervisors/agents
- [x] Recordings archive UI + Prisma model (demo player)
- [ ] Real auth (Phase 4) replacing cookie persona
- [ ] Encrypted recording storage + MixMonitor ingest

## Commercial track (parallel)

- [x] C0 docs + packages + feature flags
- [x] C1 schema models
- [x] C5 marketing landing / pricing / signup / numbers UI (mock)
- [ ] C2 Stripe Checkout + webhooks
- [ ] C3 Entitlement middleware on API
- [ ] C4 Admin DID assign to campaign/agent
- [ ] C6 Usage metering on calls
- [ ] C7 Self-serve onboarding tied to plan

## Phase 4+ (core)

Auth → Admin → Agents → Leads → Campaigns → Telephony ARI → Agent desktop → WebRTC → …

---

## Launch gate (paid SaaS)

Do **not** claim public launch until:

1. Auth + tenant isolation tested
2. Stripe live mode + webhook verify
3. Real DID provider OR documented manual-provision ops
4. Compliance FR profile enforced on dial path
5. Backup/restore verified
6. Acceptance checklist green (`docs/ACCEPTANCE_TEST.md`)

See `docs/VERIFICATION.md` for latest machine results.
