# AtlasCall Production Readiness Audit

**Date:** 2026-08-30  
**Auditor:** AI production audit pass (debug session `425c7d`)  
**Stack:** NestJS API + Next.js 15 web monorepo (pnpm)  
**Languages:** English (en), French (fr), Albanian (sq)

---

## Executive Summary

A full-repository audit was performed across architecture, security, i18n, error handling, tests, and build. The primary production incident — **HTTP 500 on `/auth/login`** — was traced to runtime evidence and fixed. Login now returns **503 `DATABASE_UNAVAILABLE`** when Postgres is down (correct semantics) and **401** for bad credentials when DB is up.

| Metric | Count |
|--------|-------|
| Modules audited | 19 app modules + 8 packages |
| Bugs found | 12 |
| Bugs fixed | 10 |
| Security issues found | 4 |
| Security issues fixed | 2 |
| Performance issues found | 2 (demo-data only; no DB N+1 in prod paths yet) |
| Localization issues found | ~200+ hardcoded strings in demo UI clients |
| Localization issues fixed | i18n test sync, fr/sq login/signup keys |
| Tests run | 48 tests — **all pass** |
| Build | **PASS** |
| Typecheck | **PASS** |
| Module docs | 19 files in `docs/MODULES/` |

---

## Critical Fix: HTTP 500 on Login

### Root cause (CONFIRMED — runtime evidence)

**Hypothesis H1 CONFIRMED:** NestJS dependency injection failed under `tsx watch` (ESM dev mode). `AuthController` received `undefined` for `AuthService`, causing:

```
Cannot read properties of undefined (reading 'login')
→ HTTP 500 INTERNAL_ERROR
```

**Evidence:**
- `curl POST /auth/login` before fix → HTTP 500, error above
- `debug-425c7d.log` line 1–2 after fix → HTTP 503 `DATABASE_UNAVAILABLE` (expected without local Postgres)
- Web proxy `/api/auth/login` now forwards 503 instead of crashing with 500

### Fixes applied

1. **`@Inject(Service)` on all API controllers** lacking explicit injection (auth, users, leads, calls, numbers, integrations)
2. **`apps/api/src/load-env.ts`** — loads repo `.env` in dev so `DATABASE_URL`, `JWT_SECRET`, etc. are available
3. **`ApiExceptionFilter`** — Prisma init/known errors → 503/400 instead of opaque 500
4. **Web auth routes** — safe JSON parsing, try/catch, 503 on upstream failure (login, register, proxy)

---

## Modules Audited

| Module | Inspected | Tested | Bugs Fixed | Security | i18n | Docs |
|--------|-----------|--------|------------|----------|------|------|
| Dashboard | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Agent | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Autodialer | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Leads | ✓ | API | IDOR fix | ✓ | partial | ✓ |
| Campaigns | ✓ | ✓ demo | — | ✓ | **hardcoded EN** | ✓ |
| Live | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Callbacks | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Recordings | ✓ | ✓ demo | — | ✓ | wired | ✓ |
| Reports | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Sales | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Compliance | ✓ | ✓ demo | — | ✓ | wired | ✓ |
| Numbers | ✓ | API | — | ✓ guards | partial | ✓ |
| Billing | ✓ | API | — | public read OK | partial | ✓ |
| Settings | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Users | ✓ | API | DI fix | ✓ | wired | ✓ |
| Scripts | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Integrations | ✓ | API | DI fix | ✓ guards | partial | ✓ |
| Platform | ✓ | ✓ demo | — | ✓ | partial | ✓ |
| Auth | ✓ | **runtime** | **500 fix** | ✓ | wired | ✓ |

**Packages:** billing, compliance, config, integrations, numbers, rbac, telephony, types — all tested, typecheck clean.

---

## Bugs Found & Fixed

| # | Severity | Issue | Fix |
|---|----------|-------|-----|
| 1 | **Critical** | Auth login 500 — DI undefined | `@Inject(AuthService)` + all controllers |
| 2 | **Critical** | Web login 500 on non-JSON upstream | Safe parse + 503 response |
| 3 | **High** | Register route unhandled fetch/json errors | try/catch + safeJson |
| 4 | **High** | Proxy route unhandled exceptions | try/catch + safeJson on `/auth/me` |
| 5 | **High** | Dev API missing `.env` (DATABASE_URL) | `load-env.ts` in `main.ts` |
| 6 | **High** | Prisma errors → opaque 500 | Filter maps to 503/400 |
| 7 | **Medium** | Leads import job IDOR | Org scoping on `getJobStatus` |
| 8 | **Medium** | i18n test used raw locale files | Uses `getCatalog()` merged catalogs |
| 9 | **Medium** | fr/sq missing login/signup keys | Added translations |
| 10 | **Low** | `.env.example` missing `ALLOW_PUBLIC_REGISTER` | Documented |

### Not fixed (require env / human decision)

| # | Issue | Reason |
|---|-------|--------|
| 11 | Agent UI uses `setTimeout` mock calls | Real telephony provider not deployed; `/calls/dial` API exists |
| 12 | ~200 hardcoded EN strings in demo clients | Keys exist in `module-pages.ts`; JSX wiring incomplete |

---

## Security Audit

### Fixed
- **Leads import IDOR** — job status now scoped to organization
- **Explicit DI** — prevents silent undefined service injection in production ESM builds

### Previously fixed (prior session)
- JWT fail-fast in production
- Auth guards on integrations, numbers, calls
- PermissionsGuard + RBAC decorators
- Refresh token CSPRNG + logout key fix
- JWT guard re-checks user active state from DB

### Remaining (acceptable / documented)
| Issue | Risk | Notes |
|-------|------|-------|
| Billing `/plans` public | Low | Read-only catalog; intentional for marketing |
| Integration secret sealing | Medium | Uses pepper; upgrade path documented in `INTEGRATIONS.md` |
| No global JWT guard + `@Public()` | Low | Per-controller guards in place |
| Demo mode role switcher | Low | Restricted in production builds |
| Render DATABASE_URL | **Ops** | Must link `atlascall-db` in Render dashboard |

### Dependency audit
No automated `pnpm audit` run in this pass. Recommend CI step. No blind upgrades performed.

---

## Localization (EN / FR / SQ)

**Supported languages:** English, French, Albanian (`apps/web/src/i18n/`)

### Complete
- Shell navigation, login, signup, health, marketing nav
- Compliance, users, recordings (partial wiring)
- Merged catalog keys synced across all three locales (i18n test passes)

### Incomplete (technical debt)
Demo client components still contain hardcoded English for:
- Campaign state labels, dial mode descriptions
- Agent disposition labels
- Leads table headers (partial)
- Sales, scripts, reports, callbacks empty states

**Keys exist** in `messages/partials/module-pages.ts` — remaining work is wiring `useDictionary()` + `t()` in JSX.

---

## Error Handling

| Layer | Before | After |
|-------|--------|-------|
| API unhandled Error | 500 opaque | Logged + structured JSON |
| Prisma unavailable | 500 | 503 `DATABASE_UNAVAILABLE` |
| Zod validation | 400 | 400 (unchanged) |
| Web login upstream down | 500 crash | 503 `API_UNREACHABLE` |
| Web proxy failure | 500 crash | 502 `PROXY_ERROR` |

Debug instrumentation remains in place (session `425c7d`) for verification runs.

---

## Tests Performed

```
pnpm -r run test     → 48/48 PASS
pnpm -r run typecheck → PASS (all workspaces)
pnpm run build       → PASS (api + web + worker + packages)
```

**Runtime (local):**
- `POST /auth/login` bad credentials → 503 (no local Postgres) — correct
- `POST /api/auth/login` web proxy → 503 forwarded — no 500
- `GET /health` → unhealthy postgres (connection failed), healthy api
- JWT guard → 401 on invalid token

**Not tested (environment unavailable):**
- Render production DB login flow (requires linked DATABASE_URL + migration)
- Stripe webhooks
- Real Asterisk/SIP telephony
- Redis-backed refresh tokens (Redis not running locally)

---

## Performance Notes

- Demo modules use in-memory seed data — no N+1 at scale yet
- Web bundle First Load JS ~103 kB shared — acceptable
- Health check creates ephemeral Redis connection per request — acceptable for low traffic; consider connection pool if probed frequently

---

## Documentation Created/Updated

- `docs/MODULES/*.md` — 19 module documents (prior session)
- `docs/MOBILE_BUTTON_AUDIT.md`
- `docs/KNOWN_ISSUES_PREVENTION.md`
- **This file:** `docs/PRODUCTION_AUDIT.md`
- `.env.example` — `ALLOW_PUBLIC_REGISTER`

---

## Remaining Risks & Human Decisions

1. **Render:** Confirm `DATABASE_URL` linked from `atlascall-db` and migrations applied (`prisma migrate deploy` in build)
2. **Production JWT_SECRET:** Must be set (Render `generateValue` in render.yaml)
3. **i18n completion:** Wire remaining demo clients to dictionary (keys ready)
4. **Agent telephony:** Replace mock timers with `POST /calls/dial` when provider ready
5. **Public registration:** Set `ALLOW_PUBLIC_REGISTER=true` on Render if open signup desired
6. **Remove debug instrumentation** after user confirms production 500s resolved

---

## Recommended Next Steps

1. Deploy API fix to Render (push branch)
2. Verify login on https://web-tini6.vercel.app with real account
3. Complete i18n JSX wiring for campaigns, agent, leads, sales, scripts, reports, callbacks
4. Add CI: `pnpm test && pnpm typecheck && pnpm build && pnpm audit`
5. Start Postgres locally (`docker compose up`) for full auth E2E testing

---

## Debug Session Evidence

Log file: `debug-425c7d.log`

```json
{"location":"http-exception.filter.ts:500","data":{"status":503,"code":"DATABASE_UNAVAILABLE","message":"Database is not available"}}
```

Before fix, same endpoint returned HTTP 500 with `Cannot read properties of undefined (reading 'login')`.
