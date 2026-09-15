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