# AI Handoff — AtlasCall (SuperProject)

**Purpose:** Give the next AI full context on what this project is, what the user asked for, what we built, what we discussed, and what to do next.  
**Read this first** before making changes.  
**Last updated:** 2026-08-28  
**Repo:** https://github.com/tinikneyy/atlascall (private)  
**Workspace:** `C:\Users\Admin\Desktop\SuperProject` only

---

## 1. Critical rules from the user

1. **Do NOT touch `assolution`** or any other project on the Desktop. Work only in **SuperProject** → GitHub **`tinikneyy/atlascall`**. User was explicit about this after a scare about mixing repos.
2. **This is a real product**, not a demo/mockup/tutorial. Build production-quality software, but current UI has **demo/simulation** layers until Stripe + real SIP carriers are connected.
3. **France** = first **compliance market**, NOT the UI language. Default UI language is **English**; also **Albanian (sq)** and **French (fr)** via language switcher.
4. **Suppliers later:** User will integrate Telnyx/OVH/Twilio/etc. later. Admin panel for integrations must be ready so they only paste API keys — do not require live carrier accounts now.
5. **Test before claiming done.** User complained when autodialer 500'd without verification. Always run typecheck, tests, build, and hit key URLs locally.
6. **Don't stop / don't ask permission** for routine engineering (tests, docs, fixes). Only ask for credentials, paid services, or major product decisions.
7. **Fail-safe outbound:** Compliance before dial. Unknown suppression/consent/telephony health → **DO NOT CALL**.
8. **Future goal:** Sell as hosted SaaS (Kavkom-style) with subscriptions + included VoIP numbers. Self-host path remains supported.

---

## 2. What the product is

**AtlasCall** — self-hosted / future hosted **outbound sales call-center platform**:

- Web app + admin + agent desktop
- Campaigns, leads, autodialer (simulated for now)
- CRM/sales pipeline (demo screens)
- Compliance engine (France opt-in first)
- VoIP numbers + subscriptions (billing scaffold)
- Telephony via `TelephonyProvider` (Mock now; Asterisk ARI default later; VICIdial optional)
- Multi-tenant SaaS direction: platform admin creates tenant call-centers

Baseline spec: `SPEC.md` / `spec.pdf` in repo root.

---

## 3. Conversation summary (what we talked about)

| Topic | User intent | What we did |
| --- | --- | --- |
| **Start project** | Read full PDF spec; research; foundation; don't code everything at once | Created docs, monorepo, packages, doctor, tests, CI |
| **GitHub** | Connect repo | Logged in as **tinikneyy**; private repo **atlascall**; pushed to origin/main |
| **Don't mix assolution** | Only SuperProject | Confirmed; never modified assolution |
| **Keep going** | Don't stop | Continued scaffolding without waiting for approval |
| **Kavkom-style SaaS** | Subscriptions, included numbers, sell later | `@atlascall/billing`, `@atlascall/numbers`, marketing site, Prisma org/subscription models |
| **Suppliers later** | Admin ready for API keys only | `@atlascall/integrations`, `/app/admin/integrations`, sealed secrets store |
| **Why only France?** | Confused UI vs market | Clarified; added **EN / SQ / FR** i18n, English default |
| **Few modules / no autodialer** | Wants full product tour | Added demo modules: autodialer, agent, leads, campaigns, live, callbacks, recordings, sales, reports, compliance |
| **Test paid number** | Random number marked paid for UI test | Demo DID **`+33184990042`** (`DEMO_PAID_E164`) — simulated only, no real call |
| **Autodialer 500 error** | Test yourself | Fixed `next/headers` leaking into client bundle; rebuilt `@atlascall/numbers`; verified routes 200 |
| **This handoff file** | Tell next AI what we did | This document |

---

## 4. Repository layout (high level)

```
SuperProject/
  apps/
    api/          NestJS + Fastify — health, billing, numbers, integrations, telephony mock
    web/          Next.js 15 — marketing, tenant app, platform console, i18n
    worker/       BullMQ scaffold (idle)
  packages/
    billing/      Plans, entitlements, Stripe scaffold
    compliance/   Fail-closed eligibility engine
    config/       Zod env schema
    integrations/ Supplier catalog (Telnyx, OVH, Twilio, Asterisk, Stripe, SMTP, …)
    numbers/      NumberProvider + MockNumberProvider + demo paid DID
    rbac/         Permission matrix + nav by role (if present)
    telephony/    TelephonyProvider + MockTelephonyProvider
    types/        Shared types
  docs/           RESEARCH, ARCHITECTURE, DECISIONS, ROADMAP, etc.
  scripts/doctor.ts
  docker-compose.yml   Postgres + Redis (localhost-bound)
  SPEC.md / spec.pdf
```

---

## 5. What is implemented (working / demo)

### Documentation
- `docs/RESEARCH.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `DEPENDENCY_DECISIONS.md`
- `docs/SAAS_PRODUCT.md`, `INTEGRATIONS.md`, `COMPLIANCE_FRANCE.md`
- `docs/ROADMAP.md`, `VERIFICATION.md`, `ROLES_AND_TENANCY.md`

### Backend (`apps/api`)
- NestJS modules: health, billing, numbers, integrations, telephony (mock)
- Endpoints include: `/health`, `/billing/plans`, `/numbers/catalog`, `/admin/integrations/*`
- Integration config stored in `apps/api/data/integrations.json` (gitignored); secrets sealed, never returned
- Prisma schema: Organization, Subscription, DidNumber, UsageLedger, IntegrationConfig, User/roles, recordings model (see schema)
- **NOT VERIFIED without Docker:** Postgres migrations against live DB

### Frontend (`apps/web`)
- **Marketing:** `/` — pricing, features, try demo CTA
- **Tenant app:** `/app/*` — dashboard, autodialer, agent, leads, campaigns, live, callbacks, recordings, sales, reports, compliance, numbers, billing, users, admin integrations
- **Platform console:** `/platform` — create/manage call-center tenants (platform super admin)
- **i18n:** `en` (default), `sq`, `fr` — cookie `atlascall_locale`
- **Demo role switcher:** cookie `atlascall_role` — platform super admin / tenant admin / supervisor / agent (see `docs/ROLES_AND_TENANCY.md`)
- **Autodialer:** `/app/autodialer` — simulated dial → ring → talk → disposition (no carrier)
- **Demo paid number:** `+33184990042` shown as assigned/paid for tour

### Packages
- Compliance gate tested (fail-closed)
- Mock telephony tested
- Billing entitlements tested
- Numbers package with demo DID

### CI / tooling
- GitHub Actions: test, typecheck, build, doctor
- `pnpm run doctor` — Node, pnpm, docs, packages; warns if Docker/Postgres/Redis down

### Git (recent commits on main)
```
86f1fb1 feat: add multi-tenant RBAC demo, platform console, and full app modules
ff359d2 feat: expose billing and number catalog APIs
4387eb0 ci: add GitHub Actions verify workflow
d356396 feat: add SaaS billing, DID numbers, and commercial frontend
6e47a12 feat: initialize AtlasCall foundation with research and core packages
```

---

## 6. What is NOT done yet (do not claim these work)

| Area | Status |
| --- | --- |
| Real outbound calling (SIP/carrier) | **NOT IMPLEMENTED** — MockTelephonyProvider only |
| Stripe Checkout / webhooks | Scaffold only; needs `STRIPE_SECRET_KEY` |
| Live Telnyx/OVH/Twilio adapters | Catalog + config UI; `adapterImplemented: false` for most |
| Real auth (sessions, Argon2, 2FA) | Demo uses cookies for locale + role |
| Postgres migrations in dev | Schema exists; Docker often not running on user's machine |
| Asterisk ARI integration | Documented; not wired |
| VICIdial provider | Optional future |
| Real recording storage/playback | Demo archive UI; no MixMonitor ingest |
| Production deploy / backups / monitoring | Documented in roadmap, not built |
| Full E2E Playwright suite | Minimal tests only |
| Every UI string translated | Main app chrome yes; some API field labels / disposition values still English |
| Legal/production dialing in France | User must validate with counsel; engine is opt-in consent-first post Aug 2026 law |

---

## 7. Bugs fixed in this session (important for next AI)

1. **`next/headers` in client bundle** — Split i18n: `get-dictionary.ts` has `import "server-only"`; client-safe helpers in `format.ts` / `catalog.ts`. Do not import `get-dictionary.ts` from client components.
2. **`DEMO_ORG_ID` export missing** — Rebuild `@atlascall/numbers` after source changes (`pnpm --filter @atlascall/numbers build`).
3. **NestJS DI under ESM** — Use `@Inject(Service)` on constructors in API if injection fails.
4. **GitHub workflow push** — Needed `workflow` scope on gh token; CI pushed separately.
5. **Doctor on Windows** — Uses shell for pnpm.cmd; may show DEP0190 deprecation warning.

After fixes, these returned **200** locally:
`/`, `/app`, `/app/autodialer`, `/app/agent`, `/app/leads`, `/app/campaigns`, `/app/numbers`, `/app/admin/integrations`, `/health`, API `/health`.

---

## 8. How to run locally

```bash
cd C:\Users\Admin\Desktop\SuperProject
pnpm install
cp .env.example .env   # if missing

# Optional but recommended for full stack
docker compose up -d

# Terminal 1
pnpm --filter @atlascall/api dev

# Terminal 2
pnpm --filter @atlascall/web dev
```

- Web: http://localhost:3000  
- API: http://localhost:4000  
- Try: http://localhost:3000/app/autodialer  
- Platform: http://localhost:3000/platform  

Verify before saying done:

```bash
pnpm test
pnpm typecheck
pnpm build
pnpm run doctor
```

If `.next` cache is stale after i18n changes: delete `apps/web/.next` and restart web dev.

---

## 9. Architecture decisions (short)

- **Modular monolith:** `web` + `api` + `worker`, not microservices yet.
- **Telephony:** `TelephonyProvider` interface; never scatter Asterisk/VICIdial logic in UI.
- **France compliance:** Consent-first (Bloctel ended 2026-08-11); see `docs/COMPLIANCE_FRANCE.md`.
- **SaaS:** Stripe + per-seat + DIDs + usage; multi-tenant with `organizationId`.
- **Do not embed VICIdial/EspoCRM** as required cores (AGPL); optional adapters only.
- **Default stack:** Next.js, NestJS, PostgreSQL, Redis, BullMQ, Prisma, Caddy (prod), SIP.js (later).

Full detail: `docs/DECISIONS.md`, `docs/DEPENDENCY_DECISIONS.md`.

---

## 10. Product gap vs PDF spec

The PDF describes a **full** call-center (150+ sections). We intentionally built **foundation + demo UX + commercial track scaffold** first.

**Next major phases (see `docs/ROADMAP.md`):**
1. Phase 4 — Real auth + RBAC enforcement on API (replace cookie demo)
2. Phase 3 — Run Prisma migrations + seed demo org/users/plans
3. Wire compliance gate to autodialer API before any real dial path
4. Stripe C2 + entitlement middleware
5. Asterisk ARI provider + sandbox test numbers only
6. Agent WebRTC (SIP.js)
7. Leads import (BullMQ), campaigns CRUD, real queue worker
8. Recordings ingest, reports, backups, production Docker

---

## 11. Open-source references we researched (ideas, not copied code)

User asked to learn from other GitHub projects (Kavkom-like SaaS):

- **DialN** — credit wallet, Stripe/Razorpay, Twilio telemarketing SaaS
- **LeadHunterOS** — multi-tenant, usage billing, Postgres RLS
- **PolicyJar** — Next.js + Telnyx + optional Stripe
- **OpenTeleCRM** — Asterisk ARI, telephony-first CRM

We adopted **patterns** (billing abstraction, NumberProvider, demo mode, tenant isolation) — not their codebases.

---

## 12. Instructions for the next AI

1. Read `SPEC.md` (baseline) + `docs/ROADMAP.md` (current plan).
2. Work **only** in `SuperProject` / `tinikneyy/atlascall`.
3. **Test** after meaningful changes (test, typecheck, build, curl key routes).
4. Do not import server-only modules (`get-dictionary.ts`) into `"use client"` files.
5. After changing `packages/*`, rebuild dependents or run root `pnpm build`.
6. When adding UI strings, update **en.ts, sq.ts, fr.ts** together; run `apps/web` i18n test.
7. Do not enable real outbound dialing without compliance + telephony health gates.
8. User has **not** provided Stripe keys or carrier API keys yet — use mocks.
9. Commit only when user asks (per user rules).
10. User wants to **see the full product inside** — expand demo UX toward real backend wiring incrementally, not just more placeholder pages.

---

## 13. User contact context

- GitHub account: **tinikneyy**
- Wants to eventually **sell** the platform (hosted SaaS with numbers included)
- Initial scale: ~5 agents; architecture should scale later
- Albanian + French + English audience for UI

---

## 14. Files to read first (priority order)

1. `docs/AI_HANDOFF.md` (this file)
2. `docs/ROADMAP.md`
3. `docs/ARCHITECTURE.md`
4. `docs/DECISIONS.md`
5. `docs/SAAS_PRODUCT.md`
6. `docs/ROLES_AND_TENANCY.md`
7. `SPEC.md` (full baseline — long)

---

*End of handoff. Update this file when completing a major phase or when the user changes product direction.*
