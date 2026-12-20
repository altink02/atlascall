# AtlasCall Project Review

**Date:** 2026-09-13  
**Scope:** Baseline reconciliation plus focused architecture, security, delivery, deployment, and design review.  
**Status:** Review document; no source, configuration, credential, or key material was changed.

## Executive Summary

AtlasCall has a coherent modular-monolith direction: Next.js web, NestJS/Fastify API, worker processes, Prisma, and shared domain packages. Prior audits document meaningful fixes around API error handling, live-mode honesty, recording metadata, call identity, RBAC foundations, and durable dialer work. This review builds on those audits and does not restate items already resolved.

The remaining risk is concentrated in four areas: duplicated persistence/authentication infrastructure, inconsistent tenant enforcement, insufficient high-risk test and CI coverage, and deployment configuration drift. Real telephony and media are still incomplete by design and implementation: the demo provider remains a deliberate product capability, while production deployment must not select it. The highest-value work is to establish a single Prisma/config/auth policy, make tenant isolation continuously testable, and make CI enforce the checks the repository already advertises.

## 1. Prior-Audit Reconciliation

### Review method

This document indexes and reconciles:

- `docs/CURRENT_SYSTEM_AUDIT.md`
- `docs/PRODUCTION_AUDIT.md`
- `docs/LIVE_MODE_FAKE_FEATURE_AUDIT.md`
- `docs/CALL_CENTER_PLATFORM_GAP_AUDIT.md`
- `docs/DECISIONS.md` decisions D001-D015

Severity is normalized here as **Critical**, **High**, **Medium**, or **Low**. The older P0/P1 labels are retained in the reconciliation notes but are not mixed with the new severity names.

### Existing P0/P1 inventory

| Source | Existing P0/P1 items carried into this review |
|---|---|
| `CURRENT_SYSTEM_AUDIT.md` | P0: carrier INVITE/503 and production telephony configuration, missing agent media bridge, mock/live honesty, structured telephony errors, recording ingest/honesty, doctor/media diagnostics, tenant isolation. P1: call identity/state durability, compliance pre-dial gate, emergency stop, wallet settlement, agent desktop honesty, scripts/versioning, autodialer leases, campaigns, call history, billing honesty, auth/RBAC E2E, performance, worker/job durability. |
| `PRODUCTION_AUDIT.md` | Resolved: login 500/DI failure, safe upstream error handling, dev env loading, Prisma error mapping, leads import IDOR, locale test sync, missing fr/sq auth keys. Open: hardcoded English in demo clients, real provider deployment, Render DB/migrations, Redis refresh-token path, i18n wiring, and CI audit/test/build strengthening. |
| `LIVE_MODE_FAKE_FEATURE_AUDIT.md` | Marked done: mock opt-in in application code, unconfigured provider defaults, silent recording fail-closed behavior, TwiML requirements, seed restrictions, health-gated agent state, API-backed notes/scripts, and disabled unsupported live-wall actions. Remaining: CommPeak 503, real media bridge, richer SIP/media doctor, durable multi-instance live state. |
| `CALL_CENTER_PLATFORM_GAP_AUDIT.md` | P0: quota/entitlement enforcement, wallet and immutable ledger, rate cards/pay-per-use, call pre-authorization, admin/customer workflows, financial/user audit coverage, production telephony, cross-tenant isolation tests, recordings, background jobs, and consent/campaign safety. P1: campaigns/agent presence, dashboards/reports, DNC polish, API/webhook hardening, worker queues, feature flags, and operational UX. |

### Known-item status cross-check

| Known item | Status | Evidence and decision boundary |
|---|---|---|
| Mock telephony default | **Open in deployment; fixed in application path; accepted for demo** | `apps/api/src/telephony/telephony.service.ts` and `packages/config/src/index.ts` contain fail-closed/opt-in behavior, but `render.yaml` still selects `TELEPHONY_PROVIDER: mock`. D004 and D015 explicitly preserve `MockTelephonyProvider` for demo/CI, so the defect is production selection/configuration, not existence of the provider. |
| Missing media bridge | **Open** | `docs/MEDIA_BRIDGE_ARCHITECTURE.md`, `apps/web` live softphone behavior, and the current server dial mode document a design/integration gap. D004 and D007 define Asterisk/ARI plus SIP.js as the intended real path; no decision accepts pretending that the talk path exists. |
| Silent recordings | **Fixed for honesty; open for provider ingest** | `apps/api/src/recordings/recordings.service.ts` and `recordings-honesty.test.ts` support fail-closed metadata/stream behavior. `CURRENT_SYSTEM_AUDIT.md` still identifies real provider recording ingest as missing. |
| i18n gaps | **Open** | `docs/PRODUCTION_AUDIT.md` identifies roughly 200 hardcoded demo-client strings, while locale catalogs and auth keys are synchronized. D014 accepts en/fr/sq as the supported languages; it does not accept leaving known client strings unwired. |
| Live-wallboard no-ops | **Fixed as a product-honesty issue; capability remains deferred** | `LIVE_MODE_FAKE_FEATURE_AUDIT.md` records Listen/Coach/Transfer as disabled/unsupported rather than presented as working. Push presence and actual supervisor controls remain a Medium follow-up. |
| Tenant-isolation testing | **Open** | `apps/api/src/common/org-scope.test.ts` and campaign tenant tests exist, but there is no continuous adversarial suite covering all tenant-facing services. D010/D014 do not waive isolation; D002 makes correctness more important because the system remains a modular monolith. |

### Decisions that separate defects from accepted deviations

- **D002-D003:** The modular monolith and NestJS API are intentional architecture choices, not migration defects.
- **D004/D007:** Asterisk/ARI plus SIP.js is the chosen real-media direction; mock telephony is mandatory for demo/CI. The defect is any live or production path that silently uses mock behavior.
- **D005:** Built-in CRM is intentional; EspoCRM is optional, so absence of a required EspoCRM bridge is not a defect.
- **D006/D010:** Consent-first France compliance and a fail-safe pre-dial gate are accepted product policy, not incomplete Bloctel implementation.
- **D011-D013:** SaaS billing, DID inventory, and config-first supplier integrations are product commitments with staged implementation, not evidence that every adapter must already be live.
- **D014:** English, French, and Albanian are the supported UI languages; remaining hardcoded strings are therefore a real completeness issue.
- **D015:** Demo simulation is intentional. It must remain visibly and technically distinct from live mode.

## 2. Finding Structure and Severity

Every finding below uses the same fields: **area**, **description**, **evidence**, **severity**, **risk**, and **recommendation**.

Severity levels:

- **Critical:** A credible path to cross-tenant data exposure, unauthorized production action, financial loss, or materially false live behavior.
- **High:** A major reliability, security, or delivery weakness likely to cause an outage, regression, or unsafe operation, but not demonstrated as an immediate Critical exploit.
- **Medium:** A meaningful maintainability, coverage, UX, or operational gap with bounded impact.
- **Low:** Cleanup, consistency, documentation, or polish that should be addressed after higher-risk work.

## 3. Focused Findings

### API backend architecture

#### API-001 — Multiple Prisma clients bypass the shared provider

- **Area:** API backend architecture
- **Description:** The API registers one shared `PrismaClient` in `apps/api/src/app.module.ts`, while roughly 49 source locations in `apps/api/src` construct `new PrismaClient()` directly. The current scan confirms this pattern in auth, JWT guard, audit, wallet, telephony, dialer, compliance, campaigns, and many services.
- **Evidence (file):** `apps/api/src/app.module.ts`; representative sites include `apps/api/src/auth/auth.service.ts`, `apps/api/src/auth/jwt-auth.guard.ts`, `apps/api/src/dialer/dialer.service.ts`, and `apps/api/src/compliance/pre-dial-gate.service.ts`.
- **Severity:** High
- **Risk:** Connection pools multiply across modules and tests, lifecycle/shutdown behavior diverges, and transaction boundaries cannot reliably share one client.
- **Recommendation:** Add one injected Prisma provider/module and migrate services, guards, bootstrap helpers, and controllers to constructor injection. Keep explicitly isolated migration/seed processes separate only where process boundaries require it.

#### API-002 — Authentication is opt-in at controller boundaries

- **Area:** API backend architecture
- **Description:** `JwtAuthGuard` and `PermissionsGuard` are attached with `@UseGuards(...)` across controllers; `AppModule` globally registers only `RateLimitGuard`. A newly added controller or route can therefore ship without authentication unless the author remembers the decorator.
- **Evidence (file):** `apps/api/src/app.module.ts`; `apps/api/src/auth/jwt-auth.guard.ts`; representative `apps/api/src/calls/calls.controller.ts` and `apps/api/src/auth/auth.controller.ts`.
- **Severity:** High
- **Risk:** A forgotten guard creates an unauthenticated route and makes security depend on review discipline rather than a fail-closed default.
- **Recommendation:** Introduce a global JWT guard with explicit `@Public()` exceptions, then retain `PermissionsGuard` for authorization. Add a route inventory test that fails when protected controllers are not covered.

#### API-003 — Tenant scoping is inconsistent and application-enforced

- **Area:** API backend architecture / security
- **Description:** `assertTenantAccess` is centralized but used in only a small subset of services; other code relies on ad-hoc `where: { organizationId }` filters. `schema.prisma` models the boundary at the application/query level rather than with database row-level security.
- **Evidence (file):** `apps/api/src/common/org-scope.ts`; `apps/api/src/calls/calls.service.ts`; `apps/api/src/campaigns/campaigns.service.ts`; `apps/api/prisma/schema.prisma`.
- **Severity:** Critical
- **Risk:** One omitted or incorrectly composed organization predicate can expose another tenant's records or permit cross-tenant mutation.
- **Recommendation:** Establish a uniform repository/query policy or request-scoped tenant client, require `assertTenantAccess` at service boundaries, add composite tenant-aware constraints where appropriate, and run an adversarial cross-tenant suite continuously.

#### API-004 — Dead RBAC guard and non-durable refresh fallback

- **Area:** API backend architecture / auth
- **Description:** `RbacGuard` exists separately from the active `PermissionsGuard` path, while `AuthService` falls back to an in-memory refresh-token map when Redis is unavailable.
- **Evidence (file):** `apps/api/src/auth/rbac.guard.ts`; `apps/api/src/auth/permissions.guard.ts`; `apps/api/src/auth/auth.service.ts`.
- **Severity:** High
- **Risk:** Dead authorization code increases policy drift. In-memory refresh sessions disappear on restart and are not shared across instances, causing inconsistent session behavior and reducing operational predictability.
- **Recommendation:** Remove or explicitly quarantine the unused guard after confirming references. Make Redis/database-backed refresh storage a required production dependency and make local fallback test-only with a clear startup warning.

#### API-005 — No database-level tenant boundary

- **Area:** API backend architecture / data security
- **Description:** Organization ownership is primarily enforced in application code and query filters. The schema includes organization identifiers, but the database is not the final isolation boundary.
- **Evidence (file):** `apps/api/prisma/schema.prisma`; `apps/api/src/common/org-scope.ts`.
- **Severity:** High
- **Risk:** Raw queries, future modules, background jobs, or operational scripts can bypass the same safeguards used by request handlers.
- **Recommendation:** First standardize application enforcement; then evaluate PostgreSQL row-level security or tenant-scoped database roles for the highest-sensitivity tables.

### Web frontend and API proxying

#### WEB-001 — Auth/session resolution is duplicated

- **Area:** Web frontend / session management
- **Description:** Middleware, `getAuthContext`, and the catch-all proxy each interpret access, refresh, auth-mode, and role cookies. The proxy contains its own `resolveProxyAuth` implementation and explicitly comments that it must match `getAuthContext`.
- **Evidence (file):** `apps/web/src/middleware.ts`; `apps/web/src/auth/get-auth-context.ts`; `apps/web/src/app/api/proxy/[...path]/route.ts`.
- **Severity:** High
- **Risk:** Cookie refresh, demo/live mode, and role behavior can diverge between page rendering and API requests.
- **Recommendation:** Extract one server-only session resolver with shared types and explicit demo/live policy; have middleware, server components, and proxy routes call it.

#### WEB-002 — Proxy authorization is a second policy surface

- **Area:** Web frontend / authorization
- **Description:** `allowedForRole` in the proxy independently maps paths and methods to RBAC permissions, while API controllers use `PermissionsGuard` and decorators. There is no shared route-to-permission source.
- **Evidence (file):** `apps/web/src/app/api/proxy/[...path]/route.ts`; `apps/api/src/auth/permissions.guard.ts`; `packages/rbac`.
- **Severity:** High
- **Risk:** Proxy/API drift can block valid requests or allow the proxy to forward requests that the API policy does not intend.
- **Recommendation:** Define route permissions in a shared package or generate the proxy allowlist from API metadata. Add parity tests for representative role/method/path combinations.

#### WEB-003 — Inconsistent client data-fetching conventions

- **Area:** Web frontend / API access
- **Description:** `proxyJson` in `apps/web/src/lib/live-api.ts` is the shared helper for a subset of clients, while many components hand-roll `fetch("/api/proxy/...")`; `campaigns-client.tsx` uses both patterns.
- **Evidence (file):** `apps/web/src/lib/live-api.ts`; `apps/web/src/app`; `apps/web/src/features` or module client components using direct proxy fetches.
- **Severity:** Medium
- **Risk:** Error parsing, auth refresh, loading states, and telemetry vary by component.
- **Recommendation:** Standardize on one typed proxy client, migrate module clients incrementally, and prohibit direct proxy fetches through lint or code review checks.

### Testing, CI, and shared packages

#### TEST-001 — CI does not enforce lint, coverage, or E2E

- **Area:** CI / quality gates
- **Description:** `.github/workflows/ci.yml` runs typecheck, tests, build, doctor, and a non-blocking `pnpm audit --prod || true`. The repository's lint command is not invoked, there are no coverage thresholds, and the `pnpm e2e` script is not run.
- **Evidence (file):** `.github/workflows/ci.yml`; `package.json`.
- **Severity:** High
- **Risk:** Formatting/lint regressions, untested integration failures, and coverage erosion can merge while CI remains green.
- **Recommendation:** Add a real ESLint configuration and blocking lint step, publish/enforce coverage thresholds, run a deterministic E2E smoke suite, and make audit handling explicit with an agreed severity policy.

#### TEST-002 — High-risk services and controllers lack focused tests

- **Area:** Testing
- **Description:** The requested high-risk services (`dialer.service.ts`, `hopper-lease.service.ts`, `compliance.service.ts`, `pre-dial-gate.service.ts`, `auth.service.ts`, and `wallet.service.ts`) do not have a complete matching test set; the inventory shows only a hopper lease test among the named dialer items and no controller test suite.
- **Evidence (file):** `apps/api/src/dialer/hopper-lease.test.ts`; corresponding service files under `apps/api/src`; `package.json` test scripts.
- **Severity:** High
- **Risk:** Changes to authorization, compliance gating, money movement, and call dispatch can regress without a focused behavioral signal.
- **Recommendation:** Add table-driven service tests for fail-open/fail-closed cases, idempotency, tenant boundaries, and terminal call states; add controller contract tests for auth and permission behavior.

#### TEST-003 — Shared domain packages are a strength, but provider packages are under-tested

- **Area:** Shared packages
- **Description:** `packages/rbac`, `packages/compliance`, and `packages/billing` are pure/reusable domain logic and are easier to test deterministically. Provider-heavy `packages/telephony` and `packages/numbers` have greater integration risk and need provider-contract coverage.
- **Evidence (file):** `packages/rbac`; `packages/compliance`; `packages/billing`; `packages/telephony`; `packages/numbers`.
- **Severity:** Medium
- **Risk:** Provider assumptions can break live call setup, number provisioning, or billing without package-level contract tests.
- **Recommendation:** Preserve pure package boundaries and add provider fixtures/contract tests for registration, INVITE failures, number lifecycle, and structured error mapping.

### Deployment, environment, and configuration

#### DEP-001 — Runtime configuration schema is not the source of truth

- **Area:** Deployment / configuration
- **Description:** `packages/config/src/index.ts` defines a Zod schema, but application startup and services read `process.env` directly through `apps/api/src/load-env.ts` and scattered accesses.
- **Evidence (file):** `packages/config/src/index.ts`; `apps/api/src/load-env.ts`; representative `apps/api/src/main.ts` and `apps/api/src/telephony/telephony.service.ts`.
- **Severity:** High
- **Risk:** Invalid, missing, or contradictory environment values reach runtime and fail late or select unsafe defaults.
- **Recommendation:** Parse the schema once at startup, expose a typed config object, fail fast in production, and reserve direct environment reads for the config loader.

#### DEP-002 — Deployment scripts contain fragile operational controls

- **Area:** Deployment / operations
- **Description:** `.deploy/*.mjs` includes hardcoded Render service identifiers, manual SIP-provider switching, incident-recovery database URL restoration, and smoke scripts with fallback credentials.
- **Evidence (file):** `.deploy/*.mjs`; especially `restore-database-url.mjs`, `role-permission-smoke.mjs`, and `verify-live-call.mjs`.
- **Severity:** High
- **Risk:** Deployments depend on mutable operator scripts, can target the wrong service, and may accidentally exercise privileged paths with shared credentials.
- **Recommendation:** Move service identity and all credentials to validated CI/environment inputs, replace manual provider switches with declarative deployment configuration, and make recovery scripts audited, scoped, and non-default.

#### DEP-003 — Render configuration has drift and an unsafe production default

- **Area:** Deployment / environment
- **Description:** `render.yaml` differs from checked-in Render snapshots and currently declares `TELEPHONY_PROVIDER: mock`, `SEED_ON_START: true`, and an APP_URL/repository combination that must be reconciled with the intended deployment.
- **Evidence (file):** `render.yaml`; `.deploy/render-env-full.json`; `.deploy/render-service.json`.
- **Severity:** Critical
- **Risk:** Production can boot with simulated telephony or seed/repair behavior, making live operation dishonest and creating configuration drift between source-controlled intent and deployed state.
- **Recommendation:** Keep mock available for demo/CI per D004/D015, but require an explicit production provider and production-safe seed policy. Generate or validate deployment snapshots from one source and add a CI drift check.

#### DEP-004 — Local development does not prove environment or migration parity

- **Area:** Local development / operations
- **Description:** `docker-compose.yml` provisions Postgres and Redis, while `scripts/doctor.ts` checks tool availability, file presence, and TCP reachability. It does not validate the loaded environment against the schema or verify migration status.
- **Evidence (file):** `docker-compose.yml`; `scripts/doctor.ts`; `apps/api/src/bootstrap-migrate.ts`.
- **Severity:** Medium
- **Risk:** Developers can receive a green-ish doctor result while startup will fail because credentials, schema values, or migrations are wrong.
- **Recommendation:** Add config validation, database migration status, Redis capability, and representative API health checks to the doctor command.

### Design artifacts and design-system state

#### DESIGN-001 — Abandoned design artifacts are not clearly historical

- **Area:** Design system / documentation
- **Description:** `design-preview/`, `design-research/ATLASCALL_DESIGN_DIRECTION.md`, and `design-research/DESIGN_SCORE_V3.md` describe dark-theme prototype work, while `design-research/SELECTED_CRM_COMMAND.md` identifies CRM Command as the selected direction.
- **Evidence (file):** `design-preview/README.md`; `design-preview/DESIGN_RESEARCH.md`; `design-research/ATLASCALL_DESIGN_DIRECTION.md`; `design-research/DESIGN_SCORE_V3.md`; `design-research/SELECTED_CRM_COMMAND.md`.
- **Severity:** Low
- **Risk:** Designers and engineers may implement against superseded visual guidance.
- **Recommendation:** Archive or label prototypes as historical, consolidate the three top-level design folders, and link the selected direction from the canonical design index.

#### DESIGN-002 — Adopted CRM Command direction needs checklist consolidation

- **Area:** Design system / frontend delivery
- **Description:** The CRM Command direction is selected and already represented in `apps/web/src/app/globals.css`, but its “Next pass” work is split between the selected-direction document and `docs/FRONTEND_AUDIT_CHECKLIST.md`.
- **Evidence (file):** `design-research/SELECTED_CRM_COMMAND.md`; `apps/web/src/app/globals.css`; `docs/FRONTEND_AUDIT_CHECKLIST.md`.
- **Severity:** Medium
- **Risk:** Polish work becomes hard to track and visual regressions are less likely to be resolved systematically.
- **Recommendation:** Fold the “Next pass” items into the frontend checklist, designate one canonical owner, and retire duplicate tracking once migrated.

## 4. Prioritized Remediation List

### Critical

| Type | Recommendation | Impacted files/modules | Intended change |
|---|---|---|---|
| Larger effort | Enforce uniform tenant isolation and continuous adversarial testing | `apps/api/src/common/org-scope.ts`, tenant-facing services, `apps/api/prisma/schema.prisma`, tenant tests | Centralize tenant context, cover read/write/IDOR cases across roles, and evaluate DB-level safeguards. |
| Larger effort | Remove the production mock-telephony selection | `render.yaml`, `.deploy/*`, `packages/config`, telephony bootstrap | Keep mock for demo/CI, but require an explicit real provider or fail startup in production. |
| Larger effort | Complete the real media path without live-mode pretence | `docs/MEDIA_BRIDGE_ARCHITECTURE.md`, `apps/web` softphone, `packages/telephony`, API telephony | Implement and test the chosen Asterisk/ARI plus SIP.js/WebRTC architecture, or keep controls explicitly unsupported. |

### High

| Type | Recommendation | Impacted files/modules | Intended change |
|---|---|---|---|
| Quick win | Adopt the shared Prisma provider | `apps/api/src/app.module.ts`, all direct Prisma construction sites | Replace direct clients with injected client; preserve process-isolated migration/seed exceptions. |
| Quick win | Add real lint, E2E, and coverage gates | `.github/workflows/ci.yml`, `package.json`, ESLint config | Make advertised quality checks blocking and measurable. |
| Quick win | Remove or quarantine dead `rbac.guard.ts` | `apps/api/src/auth/rbac.guard.ts`, auth module/tests | Eliminate duplicate authorization semantics after reference verification. |
| Larger effort | Make auth policy fail closed globally | API controllers, `JwtAuthGuard`, `PermissionsGuard`, route tests | Use a global JWT guard with explicit public routes and shared permission metadata. |
| Larger effort | Adopt typed runtime configuration | `packages/config`, `apps/api/src/load-env.ts`, web/worker startup | Parse once, fail fast, and inject validated config. |
| Larger effort | Make refresh sessions durable in production | `apps/api/src/auth/auth.service.ts`, Redis/session storage | Remove production dependence on the in-memory fallback and test restart/multi-instance behavior. |
| Larger effort | Test high-risk services and controllers | dialer, compliance, auth, wallet, controller test directories | Cover money, consent, tenant boundaries, provider failures, and terminal states. |
| Larger effort | Harden deployment as code | `.deploy/*.mjs`, `render.yaml`, snapshots, CI | Remove hardcoded identities/fallback credentials, validate drift, and make recovery explicit. |

### Medium

| Type | Recommendation | Impacted files/modules | Intended change |
|---|---|---|---|
| Larger effort | Consolidate web session and proxy authorization | middleware, `get-auth-context.ts`, proxy route, `packages/rbac` | Share auth resolution and permission metadata across page and API paths. |
| Quick win | Standardize web API access | `apps/web/src/lib/live-api.ts`, module clients | Migrate direct proxy fetches to one typed helper and add an enforcement rule. |
| Larger effort | Add provider contract tests | `packages/telephony`, `packages/numbers`, API adapters | Test registration/INVITE errors, number lifecycle, and structured failure mapping. |
| Larger effort | Improve doctor parity checks | `scripts/doctor.ts`, config package, migration bootstrap | Validate config, migrations, Redis behavior, and representative API health. |
| Larger effort | Finish i18n wiring | web demo clients, locale catalogs | Replace remaining hardcoded client strings with dictionary lookups and add a missing-key check. |
| Larger effort | Consolidate CRM Command polish tracking | selected design doc, frontend checklist, globals CSS | Make one checklist authoritative and track visual follow-through. |

### Low

| Type | Recommendation | Impacted files/modules | Intended change |
|---|---|---|---|
| Quick win | Label or archive superseded design prototypes | `design-preview/`, design research docs | Mark dark-theme prototypes historical and link the adopted direction. |
| Quick win | Document accepted deviations and status vocabulary | `docs/PROJECT_REVIEW.md`, audit index | Keep future audits from reopening D002-D015 decisions as defects. |

## 5. Review Boundaries and Follow-up

This review is intentionally an index and reconciliation, not a replacement for the detailed audit documents. It does not claim that carrier routing, production database linkage, media interoperability, or live role E2E behavior has been proven. It also does not remove, rotate, redact, or modify any existing key or credential-bearing value. Future review passes should update each finding with a test, deployment evidence, or an explicit decision reference before changing its status.
## 6. Repair pass — 2026-12-20

**Branch:** `arena/5e2e06c2-atlascall` (from `5dd5ce1`)  
**Scope:** implement the highest-value items from sections 1–4 above; no deployment, no production data, no dependency upgrades.

### 6.1 Baseline captured before editing

| Check | Command | Result |
|---|---|---|
| Install | `pnpm install --frozen-lockfile` | PASS (241 packages) |
| Packages | `npx vitest run` in each `packages/*` | PASS (rbac 20, types 1, telephony 29 at baseline, billing 6, compliance 6, config 2, integrations 4, numbers 6) |
| Web | `npx vitest run` in `apps/web` | PASS (36 tests / 13 files) |
| API unit tests | `npx vitest run` in `apps/api` | 18 files PASS / 7 files FAIL — **all 7 fail only because `@prisma/client` is not generated in this sandbox** |
| API `pretest` | `pnpm --filter @atlascall/api test` | BLOCKED — `prisma generate` needs `binaries.prisma.sh`, which the sandbox cannot reach (TLS reset). Not a code failure. |
| API `typecheck` / `build` | `tsc -p tsconfig.json --noEmit` | BLOCKED for the same reason; the 154 reported errors are all cascades of the ungenerated client (`Prisma.*WhereInput` missing, implicit `any` on query results). |

Because the API typecheck/build cannot run offline, every API change below is covered by unit/regression tests that do run, plus a static verification script for the mechanical refactor (path resolution, duplicate declarations, missing imports — 0 problems).

### 6.2 Findings fixed in this pass

| ID | Sev. | Finding (evidence) | Fix |
|---|---|---|---|
| SEC-001 | **Critical** | `apps/api/.env.production` (tracked) shipped `SESSION_SECRET=atlascall-prod-secret-key-32chars`. That variable is the JWT signing key (`auth/jwt-config.ts`) *and* the AES pepper for stored carrier credentials (`integrations/secret-crypto.ts`), so a deployment copying the template signs forgeable tokens and stores decryptable provider secrets. The same file also selected `TELEPHONY_PROVIDER=mock` for production. | Template replaced with placeholders + generation instructions; `common/secret-strength.ts` now refuses empty/short/placeholder/low-entropy secrets in production (JWT and integration pepper); CI step refuses placeholder secrets and `TELEPHONY_PROVIDER=mock` in tracked production templates. |
| SEC-002 | **Critical** | `POST /telephony/webhooks/twilio/status` was `@Public()` with **no signature check**; any anonymous caller could set any call's status by `CallSid` or `?atlasCallId=`, mutating billing/statistics state. | `packages/telephony/src/twilio-signature.ts` implements Twilio HMAC-SHA1 verification (URL incl. query + sorted form params, constant-time compare). The controller verifies `X-Twilio-Signature` on both entry points and fails closed in production when `TWILIO_AUTH_TOKEN` is absent. Public URL candidates come from `API_PUBLIC_URL`/`RENDER_EXTERNAL_URL`/forwarded headers. |
| BUG-001 | Low | Both carrier webhook handlers inherited Nest's default `POST` 201 status. | `@HttpCode(HttpStatus.OK)` on `webhooks/twilio/status` and `webhooks/:provider` so carriers receive 200. |
| SEC-003 | **High** | Authentication was opt-in per controller (`@UseGuards(JwtAuthGuard)`); a new controller without the decorator was silently public. | `JwtAuthGuard` is registered as a global `APP_GUARD` (after `RateLimitGuard`); `login`/`register`/`refresh` and the token-guarded health routes are explicitly `@Public()`. The guard short-circuits when the route-level guard already authenticated the request, so no extra DB lookup. `route-protection.test.ts` freezes the public-route allow-list as a security snapshot. |
| PERF-001 | **High** | 49 `new PrismaClient()` sites (one connection pool each) — the documented API-001 finding; each instance also leaked on process lifetime. | Single shared client in `apps/api/src/common/prisma.ts` (cached on `globalThis` for dev restarts); all 49 sites now import it. |
| SEC-004 | Medium | `GET /health/detail` compared the health token with `!==` (timing oracle). | Constant-time comparison via `timingSafeEqual`. |
| REL-001 | Medium | In-memory rate-limit `Map` had no eviction — one bucket per `ip:route` for the process lifetime (memory leak / self-DoS vector). | 10k bucket cap, periodic sweep of expired windows, oldest-first eviction, `rateLimitStats()` for observability. |
| OPS-001 | Medium | CORS allow-list was hard-coded to specific Vercel/Render hostnames in `main.ts`; a new domain required a code change. | `apps/api/src/http/cors-origins.ts` resolves origins from `APP_URL`/`CORS_ORIGINS`/`CORS_EXTRA_ORIGINS`, adds the apex/www twin automatically, and keeps localhost only outside production. The currently deployed Vercel host moved to `CORS_ORIGINS` in `render.yaml`, so existing browser sessions keep working — **set `CORS_ORIGINS` before deploying this branch if you serve the web app from a host that is not `APP_URL` or its apex/www twin**. |

### 6.3 Tests added

| File | Tests | What it pins |
|---|---|---|
| `packages/telephony/src/twilio-signature.test.ts` | 10 | Reimplements Twilio's documented example vector (`0/KCTR6DLpKmkAf8muzZqo1nDgQ=`), sorted/duplicate params, forged signatures, wrong-URL replay, proxy URL candidates |
| `apps/api/src/telephony/twilio-webhook-auth.test.ts` | 10 | Signature accepted for the public URL; unsigned/forged/misrouted requests rejected; fail-closed without `TWILIO_AUTH_TOKEN` in production; explicit dev opt-out with warning |
| `apps/api/src/telephony/twilio-webhook.e2e.test.ts` | 7 | Boots the real Nest+Fastify controller with the global guards: signed callback updates call state, unsigned/forged/cross-route signatures are rejected (401 + `INVALID_TWILIO_SIGNATURE`), non-public routes are denied by default (401 `NO_TOKEN`), form bodies are parsed |
| `apps/api/src/common/secret-strength.test.ts` | 8 | Placeholder/short/low-entropy secrets rejected; production JWT and integration-pepper paths throw on the committed template value |
| `apps/api/src/auth/route-protection.test.ts` | 6 | Global `JwtAuthGuard` stays registered; public-route allow-list unchanged; login/register/refresh stay public; session routes never public; Twilio signature + carrier secret checks stay wired |
| `apps/api/src/common/rate-limit.test.ts` | 6 (was 2) | Window expiry, key independence, bucket-count bound under rotating keys, periodic sweep |
| `apps/api/src/http/cors-origins.test.ts` | 6 | Env-driven origins, apex/www twins, no leftover hard-coded prod hosts, localhost only in dev, exact-match origin check |

### 6.4 Verification of this pass

| Command | Result |
|---|---|
| `npx vitest run` in `packages/telephony` | PASS — 39 tests (5 files) |
| `npx vitest run` in each other `packages/*` | PASS — billing 6, compliance 6, config 2, integrations 4, numbers 6, rbac 20, types 1 |
| `npx vitest run` in `apps/web` | PASS — 36 tests (13 files) |
| `npx vitest run` in `apps/api` | 23 files PASS (93 tests) / 7 files FAIL; the 7 are the pre-existing `@prisma/client did not initialize yet` failures (no generated client offline). All new API tests are in the passing set. |
| `npx tsc -p tsconfig.json --noEmit` in `packages/telephony` | PASS |
| `npx tsc -p tsconfig.json --noEmit` in `apps/api` | BLOCKED (no generated client). Filtered output: **zero** errors in any created or modified file; the only non-Prisma-cascade errors are in untouched code paths that also depend on Prisma types. |
| Import-integrity script over the 49 refactored files | 0 unresolved paths, 0 duplicate `prisma` declarations, 0 missing imports |

### 6.5 Findings investigated and disproven

- **"Carrier callbacks get 415 from Fastify"** was my initial hypothesis (Fastify's default parsers are JSON-only). The in-process Nest test showed `@nestjs/platform-fastify` already registers an `application/x-www-form-urlencoded` parser (and captures `rawBody` when `rawBody: true`), so a custom parser is unnecessary — and registering one before `app.init()` actually throws `Content type parser ... already present`, which would have crashed boot. The custom parser was removed; the behaviour is now pinned by the e2e test instead.

### 6.6 Not done / blocked

- **API build, typecheck and full test suite must be re-run in CI (or any environment with network access to `binaries.prisma.sh`)** before this branch is considered verified.
- `apps/worker` was not exercised (no queue/broker in the sandbox).
- Real telephony (CommPeak INVITE/503, Twilio trial call, media bridge), Stripe live checkout, and Redis-backed sessions remain unverified here; they require credentials and carrier infrastructure.
- Rotate `SESSION_SECRET`/`JWT_SECRET` on any deployment that ever used the value previously committed in `apps/api/.env.production`; the value is in git history and must be treated as public.
- Tenant isolation remains app-level only (`org-scope.ts`), per the earlier API-003 finding; no RLS was added.
- Rate limiting is still per-process; a Redis-backed limiter is required before running more than one API replica behind a load balancer.
- Twilio shared-key signing (`HMAC_SHA256` + `X-Twilio-Webhooks-Signature-Settings`) is not implemented; only account-auth-token HMAC-SHA1 is supported, matching the current provider configuration.

## 7. Second repair pass — 2026-12-20 (dependencies, worker, tenant isolation)

Extends §6 with the items that were left open there.

### 7.1 Findings fixed

| ID | Sev. | Finding | Fix |
|---|---|---|---|
| SEC-005 | **High** | The web proxy forwarded the deployment's `HEALTH_INTERNAL_SECRET` to the API for *any* caller whose role cookie said `PLATFORM_SUPER_ADMIN`. In demo mode that role comes from an **unsigned, user-controlled cookie**, so an anonymous visitor could read `/health/detail` (provider state, database reachability). | `apps/web/src/lib/proxy-health-token.ts` attaches the token only for `live` sessions with `PLATFORM_SUPER_ADMIN`; demo/unauthorized/unavailable sessions never get it. |
| SEC-006 | **High** | `pnpm audit --prod` reported 3 critical / 18 high advisories, including Next.js RCE ranges, a `@nestjs/platform-fastify` middleware-bypass, `fastify` auth-bypass and `nodemailer`/`zod` DoS. | Deliberate patch/minor bumps: `next` 16.3.3 → 16.5.3, `@nestjs/platform-fastify` 11.2.3 → 11.2.14, `fastify` → 5.12.10, `nodemailer` → 10.6.8, `zod` 3.25 → 4.6.7 (API + config). No major-version changes to Nest/React/Prisma. |
| BUG-002 | Medium | `POST /leads/bulk` accepted any `action` string and returned `{ affected: n }` without doing anything for unsupported actions (e.g. `assign`), i.e. a silent success; `leadIds` was unbounded. | `BulkLeadActionSchema` enumerates `delete`/`tag`, bounds `leadIds` to 1–1000 and tags to 50, requires tags for `tag`, returns the performed `action`, and writes an audit entry per bulk operation. |
| REL-002 | Medium | Worker jobs left in `processing` by a killed/redeployed worker were never retried: `claimJobs()` only scans `pending`/`failed`. | `apps/worker/src/job-reclaim.ts` returns stale locks to the queue every N ticks (`WORKER_JOB_RECLAIM_EVERY_N`, `WORKER_JOB_STALE_AFTER_MS`). |
| REL-003 | Low | `hopping-reclaim.ts` created its own `PrismaClient` (second pool in the worker) and its test only asserted "is a function". | Prisma injected like the other worker tasks; real assertions on the WHERE/DATA clauses. |
| OPS-002 | Medium | `COMPLIANCE_FAIL_CLOSED` was documented in `.env.example`, `render.yaml` and the deployment docs but **no code read it** — a safety-looking flag that did nothing. | `apps/api/src/compliance/fail-closed-policy.ts` validates the value and refuses to start production with `false`, since the gate is always fail-closed. |
| DX-001 | Medium | Ten controllers each inlined `.error.errors.map(...)`; Zod 4 removed `.errors`, so the duplication had to be touched in ten places during a security upgrade. | `apps/api/src/common/zod-validation.ts` (`zodErrorMessage`) supports `.issues` with a legacy `.errors` fallback. |
| BUG-003 | Low | `WebhookEndpoint.secretHash` actually stores the shared HMAC **signing secret** (the comment says so, the column name does not). | Documented here; renaming needs a migration and is deferred. |

### 7.2 Tests added / upgraded

| File | Tests | Pins |
|---|---|---|
| `apps/api/src/leads/leads.tenant.test.ts` | 11 | Reads/writes are org-scoped, tenant roles without an org are refused, cross-tenant `get`/`update` throw, bulk actions validate, only owned ids are deleted, tags merge, audits written |
| `apps/api/src/compliance/pre-dial-gate.test.ts` | 13 | Unhealthy telephony, missing org, suspended/archived/manual suspension, emergency stop with reason, French DNC normalisation, BLOCKED reason mapping, compliance-store exception never dials, free-test warning notes, `COMPLIANCE_FAIL_CLOSED` policy |
| `apps/worker/src/job-reclaim.test.ts` | 3 | Stale-window computation, only `processing` rows touched, requeue fields |
| `apps/worker/src/hopper-reclaim.test.ts` | 2 (was 1 vacuous) | Lease-release filter and cleared fields |
| `apps/web/src/lib/proxy-health-token.test.ts` | 5 | Health token only for live platform operators |

### 7.3 Verification of this pass

| Command | Result |
|---|---|
| `npx vitest run` in `apps/api` | 117 tests pass across 25 files; the same 7 pre-existing `@prisma/client` failures |
| `npx vitest run` in `apps/worker` | 7 tests pass (4 files) — previously 1 file failed on the ungenerated client |
| `npx tsc -p tsconfig.json --noEmit` in `apps/worker` | PASS |
| `npx vitest run` in `apps/web` | 41 tests pass (14 files) |
| `pnpm audit --prod` | re-run after the bumps; remaining advisories are recorded in §7.4 |

### 7.4 Dependency advisories: before → after

`pnpm audit --prod` went from **56 advisories (3 critical, 18 high)** to **1 (0 critical, 1 high)**:

- Critical Next.js RCEs (ImageResponse, SVG image optimisation) and the Next SSRF/Server-Action DoS are fixed by `next@16.5.3`.
- `@nestjs/platform-fastify@11.2.14` closes the path-scoped middleware bypass; `fastify@5.12.10` closes the malformed-URL auth bypass.
- `nodemailer@10.6.8`, `zod@4.6.7` (API + config) close the addressparser and validation DoS advisories.
- Root `pnpm.overrides` pin patched patch/minor releases of transitive packages: `fast-uri@^4.2.3`, `source-map-js@^1.2.2`, `semver@^7.8.6`, `effect@^3.22.1`.

**Accepted, documented rather than patched:** the single remaining high advisory is
`deepmerge-ts < 8` reached through `prisma > @prisma/config > deepmerge-ts`. It is fixed only by a **major** bump (8.x) of a dependency of the Prisma CLI, which runs at build/migrate time against the repository's own config file — it never processes request data. Overriding a major version there risks breaking migrations for no reachable gain, so it is recorded as accepted. Revisit when Prisma ships a release that depends on `deepmerge-ts@8`.

### 7.5 Still not covered

- Tenant isolation is now regression-tested for the lead service only; calls, wallet and campaigns still rely on `org-scope.ts` plus their own filters.
- The worker remains undeployed per `README.md`; the reclaim logic is unit-tested, not exercised against a live queue.
- Redis-backed refresh-token storage, real carrier calls, and Stripe live checkout are unchanged and still unverified here.

## 8. Third repair pass — 2026-12-20 (money-path atomicity, Zod 4 typing)

### 8.1 Findings fixed

| ID | Sev. | Finding | Fix |
|---|---|---|---|
| DATA-001 | **High** | `WalletService` read `balanceCents`/`reservedCents` and wrote back an **absolute** value inside `$transaction`. Under Postgres READ COMMITTED two concurrent writers read the same balance, so one mutation is lost: two simultaneous call charges bill once, concurrent top-ups vanish, and reservations drift. Affects `mutate`, `finalizeCallCharge`, `reserveForCall`, `releaseReservation`. | Every balance/reservation change is now an atomic `increment`/`decrement` guarded by a `WHERE` clause (`balanceCents >= floor - amount`, `reservedCents >= release`); ledger `balanceBefore/After` come from the row the database returned. `reserveForCall` increments then re-checks the returned row and throws to roll back if the reservation would exceed the limit. |
| BUG-004 | High | Zod 4 migration typing: the hand-rolled `parseOrThrow` structural type (`error?: { errors }`) and ten inline `.error.errors` sites no longer type-check; CI typecheck failed on the previous commit. | `parseOrThrow<S extends ZodType>` in `auth`/`platform` controllers returns `S['_output']`; all message formatting goes through `zodErrorMessage()` (`.issues`, `.errors` fallback). Test doubles were given explicit loose types so partial fixtures are not Prisma row types. |

### 8.2 Tests added

`apps/api/src/wallet/wallet.atomicity.test.ts` (8): credits go through a guarded `updateMany` with `increment` and never an absolute write; a debit crossing the credit limit writes no ledger row; non-integer/zero amounts are rejected before any query; call charges decrement atomically and release the reservation without going below zero; reserving uses `increment` and rolls back when it would exceed the limit; frozen wallets cannot reserve.

> These run against a mocked `$transaction` (the sandbox has no Postgres). They verify the SQL shape the service issues — the property that prevents lost updates — not real lock behaviour. Concurrency must still be exercised against a real database before release.

### 8.3 Verification

| Command | Result |
|---|---|
| `npx vitest run` in `apps/api` | 125 tests pass (26 files) + the same 7 pre-existing `@prisma/client` file failures |
| `npx tsc -p tsconfig.json --noEmit` in `apps/api` | 157 errors, **all** ungenerated-client cascades (TS2694/TS2305/TS2339 on Prisma namespaces, TS7006 on untyped rows); zero in the new/changed logic beyond those cascades |
| `npx tsc -p tsconfig.json --noEmit` in `apps/web` | PASS (with `next@16.5.3`) |
| GitHub CI `verify` on the final commit | **PASS** — Install, Typecheck, Test (`pnpm test` with a generated Prisma client), Build (packages + API + Next 16.5.3 web), Doctor |
| GitHub CI `scan` | **PASS** (secret scan incl. the new placeholder/mock-telephony guard) |
| Vercel | **Blocked externally**: commit status `Deployment was blocked` with a Vercel team/permission URL. Not a build failure — the same check failed before this branch's changes and the production build is exercised by CI's Build step. |

## 9. Fourth repair pass — 2026-12-20 (distributed rate limiting, isolation coverage)

### 9.1 Findings fixed

| ID | Sev. | Finding | Fix |
|---|---|---|---|
| REL-004 | Medium | The rate limiter counted in a process-local `Map`, so N API replicas gave every client N× the configured budget and a restart reset all counters — the limits protecting `POST /auth/login` were decorative behind a load balancer. | `common/redis-client.ts` (connects only when `REDIS_URL` is set, cached, one client) + `checkRateLimitDistributed()` (Redis fixed-window `INCR`/`PEXPIRE`). `RateLimitGuard` is async, prefers Redis, and falls back to the in-process window when Redis is absent or erroring — degraded, never open. |

### 9.2 Tests added

| File | Tests | Pins |
|---|---|---|
| `apps/api/src/common/rate-limit.test.ts` | 12 total (+6) | Distributed window allows up to the limit then blocks, TTL set only on the first increment, per-key independence, `null` on Redis failure so the caller falls back, and no Redis connection attempt when `REDIS_URL` is unset |
| `apps/web/src/lib/client-boundary.test.ts` | 2 | No `"use client"` component imports a server-only module (`@/i18n/get-dictionary`, `@/auth/get-auth-context`, `next/headers`, `@/lib/api-base`) — the regression class recorded in `docs/AI_HANDOFF.md`; `import type` is correctly ignored because it is erased |
| `apps/api/src/common/tenant-isolation.test.ts` | 9 | Call lists scoped by org, agents restricted to their own calls, tenant roles without an org refused, super-admin `orgId` filter, cross-tenant and colleague call reads refused, campaign list scoped, cross-tenant campaign read/update refused |

Tenant isolation is now regression-tested for **leads, calls and campaigns** — the three services where a missing `organizationId` filter leaks another tenant's data.

### 9.3 Verification

| Command | Result |
|---|---|
| `npx vitest run` in `apps/api` | 140 tests pass (27 files) + the 7 pre-existing `@prisma/client` file failures |
| `npx tsc -p tsconfig.json --noEmit` (filtered to changed files) | no errors attributable to this pass |
| GitHub CI `verify` / `scan` on the pushed commit | see the PR checks |

### 9.4 Deliberately left open

- `AuthService` and `HealthService` still construct their own ioredis clients; consolidating them onto `common/redis-client.ts` touches refresh-token storage and should be its own change with integration tests.
- Rate limiting uses a fixed window in Redis (burst at the window edge) rather than a sliding window; acceptable for login throttling and documented.
