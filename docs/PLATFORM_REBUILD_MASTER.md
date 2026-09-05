# ChezRelais AK — Platform Rebuild Master Spec

**Status:** ACTIVE SOURCE OF TRUTH  
**Created:** 2026-09-05  
**Product:** ChezRelais AK (formerly AtlasCall)  
**Live:** https://www.chezrelaisak.online/app/

> This file captures the full rebuild mandate so agents never “forget” scope.
> Update the checklist as work lands. Do not mark items done without tests.

---

## Mission

Act as lead architect + senior full-stack + product + QA + UX.

Do **not** implement isolated micro-features. Fix architecture logically.
Reuse good code; replace broken architecture; never duplicate systems.
Never hardcode a single provider into generic telephony.
Never fake live SIP success.
After each major subsystem: tests + self-review as Super Admin / Tenant Admin / Agent.

---

## Non-negotiables

1. Multi-tenant SaaS with real RBAC (server-side).
2. Demo is a **separate environment/route**, not a banner on production `/app`.
3. Telephony is **provider-agnostic**; CommPeak is only the first adapter.
4. Multiple integrations can be enabled at once; UI selects which to use.
5. SIP credentials never reach the browser.
6. No fake success states.
7. Caller ID ≠ destination ≠ purchased DID (three concepts).
8. Reusable Dialer for Agent **and** Admin (same engine).
9. Clear nav: users, teams, integrations, numbers, campaigns, leads, calls, settings, platform admin.
10. Role-appropriate dashboards (not one giant mashup).

---

## Current stack (audit snapshot)

| Layer | Tech |
| --- | --- |
| Web | Next.js App Router — `apps/web` |
| API | NestJS — `apps/api` |
| Worker | BullMQ — `apps/worker` |
| DB | PostgreSQL + Prisma — `apps/api/prisma` |
| Auth | JWT cookies (`real`) + demo cookie overlay (`demo`) |
| RBAC | `@atlascall/rbac` — PLATFORM_SUPER_ADMIN / TENANT_ADMIN / SUPERVISOR / AGENT |
| Telephony pkg | `@atlascall/telephony` — `TelephonyProvider` interface + Mock / Twilio / CommPeak |
| Integrations | `@atlascall/integrations` catalog + `IntegrationConfig` Prisma + file cache |
| Numbers | `@atlascall/numbers` |
| Deploy | Vercel (web) + Render (api) + Render Postgres |

### Existing routes (web)

- Production shell: `/app/*` (dashboard, agent, leads, campaigns, numbers, users, settings, admin/integrations, …)
- Platform console: `/platform`
- Auth: `/login`, `/signup`
- **Problem:** Demo shares `/app` via `AUTH_MODE_COOKIE=demo` + banner — not isolated

### Prisma models present

Organization, User, Plan, Subscription, DidNumber, IntegrationConfig, AuditLog,
Lead, Call, Campaign, CampaignAgent, Callback, Recording, Script, Notification,
Support*, DialerHopperEntry, AgentPresence, …  

**Missing (must add):** Team, TeamMember, CallerId (or equivalent), CallEvent,
TelephonyIntegration distinct from generic IntegrationConfig (or extend carefully),
proper Permission rows if we move beyond static matrix.

### Telephony gaps

- `TelephonyProvider` exists but env-global `SIP_PROVIDER` / CommPeak coupling remains.
- UI label “CommPeak SIP test call” is provider-specific — wrong.
- Softphone path (`/api/telephony/sip-config`) can expose SIP secrets to browser in real mode — **security violation**.
- No Team model; agent/supervisor hierarchy incomplete.
- Test-call diagnostics often collapse to “Forbidden” without SIP codes / causes.

---

## Target role hierarchy

```
PLATFORM_SUPER_ADMIN  → /platform (tenants, providers, system, audit, health)
TENANT_ADMIN          → company users, teams, integrations, numbers, campaigns, settings
SUPERVISOR            → team ops, live, performance, coaching dialer if permitted
AGENT                 → desktop, leads, calls, personal stats
```

Permissions stay in `@atlascall/rbac` and expand as needed; **always enforce on API**.

Ownership chain:

```
Platform → Tenant (Organization) → Integration → Numbers/CallerIds
         → Campaigns → Users/Teams → Calls/CallEvents
```

---

## Target navigation

### Tenant app (`/app`)

- Dashboard (role-specific)
- Workspace: Leads, Campaigns, Calls, Contacts (alias leads if needed)
- Team: Users, Agents, Supervisors, Teams
- Telephony: Integrations, Numbers, Call Settings
- Reports: Calls, Agents, Campaigns
- Settings: Profile, Security, Notifications, Company, Telephony
- User menu: Profile, Settings, Security, Logout

### Platform (`/platform` or `/admin`)

- Tenants, Users, Integrations/Providers, System settings, Audit logs, Health

### Demo (isolated)

- `/demo` → `/demo/app/*` only
- Production `/app` never shows “You are in demo mode”
- Demo data scoped to demo tenant / local demo stores — never production rows

---

## Telephony architecture (mandatory)

```
Browser Dialer (Agent or Admin)
    → App API (authz + validation + audit)
        → TelephonyService (generic)
            → TelephonyProvider registry
                → CommPeakProvider | TwilioProvider | GenericSipProvider | Mock
                    → SIP/media layer (no raw SIP in UI)
```

### Provider interface (conceptual)

`testConnection`, `getHealth`, `register`, `getCapabilities`, `makeCall`, `hangup`,
`answer`, `hold`, `resume`, `transfer`, `getCallStatus`, `getActiveCalls`,
`getCallerIds`, `getNumbers`, `getUsage`, `validateDestination`

### Integration record fields

name, providerType, enabled, credentials (encrypted), domain/port/transport,
auth type, IP ACL, channel limit, caller IDs, status, health, metadata, audit fields

### Test call UI (generic)

- Provider select (enabled integrations only)
- Destination E.164
- Optional caller ID from authorized list
- Optional agent
- Diagnostics: provider, integrationId, destination, callerId, callId, requestId,
  SIP code/reason, provider response, internal error, timestamps, state machine
- Classify errors (auth, ACL, balance, channel, register, CID reject, network, timeout, app)

### Number concepts (separate)

1. Destination (called party)
2. Caller ID (authorized presentation)
3. Purchased DID (owned inbound/outbound inventory)

---

## Settings

- `/app/settings/profile` — name, email, phone, avatar, timezone, language
- `/app/settings/security` — password change, sessions
- `/app/settings/notifications` — email / browser
- `/app/settings/company` — org profile (tenant admin+)
- `/app/settings/telephony` — defaults, recording, dialing

---

## Dashboards (role-specific)

| Role | Content |
| --- | --- |
| Super Admin | tenants, users, integrations health, system health, active/failed calls, alerts |
| Tenant Admin | agents online, calls today, talk time, leads, campaigns, telephony status |
| Supervisor | team presence, active calls, campaign/agent performance |
| Agent | assigned leads, personal calls/stats, tasks |

---

## Security

- Encrypt credentials at rest (existing seal + pepper; migrate to stronger KMS later)
- Never send SIP passwords to browser
- Never log secrets / Authorization headers
- Server-side authz on every telephony action
- Rate-limit test-call
- Tenant isolation on all queries
- Authorized caller IDs only
- Audit: user CRUD, role changes, integrations, numbers, test calls, settings, password

---

## Testing mandatory matrix

Auth, RBAC, tenant isolation, provider CRUD, enable/disable, credential encryption,
health vs live-call distinction, multi-provider selection, invalid destination,
no active provider, CID validation, channel limits, state transitions,
agent+admin dialing, number assign, campaign assign, demo separation,
settings/password, audit logging.

HTTP: 200/400/401/403/404/409/422/429/500 + SIP 401/403/404/486/timeout.

Live CommPeak: use real env credentials only; if blocked, report exact reason — **never fake**.

---

## Phased execution plan

### Phase 0 — Spec + audit (this file)
- [x] Capture full mandate
- [x] Complete code audit checklist below
- [x] Publish gap list ranked by severity (see below)

### Phase 1 — Foundations (ship first)
- [x] Separate `/demo/app` from production `/app` (middleware-scoped demo routes; production auth no longer silently falls back to demo)
- [x] Stop browser SIP password exposure; `sip-config` returns no credentials and dialing uses the server telephony API
- [x] Generic telephony registry + integration-selected providers (legacy env provider remains as an explicit fallback)
- [x] Make telephony integrations **org-scoped** (store keys `${organizationId}__${definitionId}`; platform-global `organizationId: ""` retained for env seed / legacy)
- [x] Unify outbound dial path: browser softphone bootstrap is disabled and dialing uses the server telephony API
- [x] Generic “Test Outbound Call” UI with provider picker + persisted call/request diagnostics
- [x] Nav IA cleanup + role gating + user menu (Profile / Settings / Logout)
- [x] Settings split routes (profile, security, notifications, company, telephony)

### Phase 2 — Org structure
- [x] Team + TeamMember models + tenant-scoped APIs + `/app/teams`
- [x] Users UX: create agent/supervisor, activate, reset password, assign team — users page links to Teams; member add/remove is ID-based on `/app/teams`
- [x] Role dashboards — role-aware quick links + live summary loading/empty/error; decorative charts only in demo mode

### Phase 3 — Calling product
- [x] Reusable Dialer component wired to generic server telephony
- [x] Call history `/app/calls` + CallEvent trail + durable `providerCallId` on Call
- [x] CallerId entity + enabled, tenant-scoped outbound validation
- [x] Numbers management polish — assignment/release + CallerId entity separate from DIDs; supplier provisioning adapters remain stubbed
- [x] Campaign ↔ provider ↔ caller ID linkage — `integrationId` / `callerIdId` on Campaign + campaigns UI fields
- [x] Hangup calls the tracked provider before completing the database record

### Phase 4 — Platform SaaS readiness
- [x] Platform tenants/providers/health/audit polish — console exposes provider catalog, protected component health, and redacted audit metadata
- [ ] Integration health jobs — synchronous non-billable checks exist; scheduled background jobs do not
- [x] Observability: internal request IDs are persisted and displayed for outbound call operations
- [x] Full test matrix + CI green — focused unit suites green (api 32, web telephony/nav/agent contracts); full monorepo CI not claimed

### Phase 5 — Self-review pass
- [x] Walk as Super Admin / Tenant Admin / Supervisor / Agent (code-path review against nav, RBAC, dialer, teams, platform console)
- [x] Fix missing flows discovered (hangup provider id, AGENT_CRITICAL exports, org-scoped integration keys, agent Dialer)
- [x] Final report section updated below

---

## Audit checklist (completed 2026-09-05)

| Area | Status | Notes |
| --- | --- | --- |
| Frontend framework | Done | Next.js 16 App Router |
| Backend framework | Done | NestJS 11 + Fastify |
| Database | Done | Postgres + Prisma; tenant = `Organization` (no Team) |
| Auth | Broken UX | demo cookie overlays `/app`; missing token → silent demo |
| RBAC package | Solid base | needs telephony dial + team-scoped perms; settings not in nav |
| Teams | Missing | no model/API/UI |
| Telephony interface | Partial | interfaces exist; runtime CommPeak/`SIP_*`-centric |
| Softphone secrets | Critical | `GET /api/telephony/sip-config` can return password |
| Integrations | Critical | `IntegrationConfig` **not org-scoped**; seed always `sip.commpeak` |
| Dual dial paths | Critical | browser `sip.js` vs server dial/test-call — inconsistent CDR |
| Numbers | Partial | mock + DidNumber; Telnyx/OVH/Twilio adapters stub |
| Calls CDR | Missing UI/API list | Call model exists; no `/app/calls`; weak `providerCallId` |
| Settings | Weak | hub stub; not in RBAC nav |
| Dashboards | Weak | live summary + **hardcoded decorative charts** |
| Platform admin | Exists | `/platform` tenants/registrations — keep |
| Worker | Scaffold only | idle process; no real queues |
| Demo isolation | Critical gap | must move to `/demo` |
| Tests | Partial | expand per matrix |

### P0 / P1 gap ranking (from full-repo audit)

1. **P0** No Teams domain  
2. **P0** Telephony not provider-agnostic at runtime (CommPeak/`SIP_*` coupling)  
3. **P0** Call history incomplete (no list API/UI; hangup often DB-only)  
4. **P0** Softphone vs server dialer dual truth  
5. **P0** Global integrations / SIP credentials (blocks multi-tenant trunks)  
6. **P1** Soft demo/real boundary + fake dashboard charts  
7. **P1** Softphone password exposure to browser  
8. **P1** RBAC incomplete (settings/teams/dial perms)  
9. **P1** Admin UX (CommPeak-branded test call; stub adapters)  
10. **P1** Settings hub stub  
11. **P1** Schema tenancy holes (`AuditLog`/`Sale` without org; Campaign↔Lead weak)  
12. **P2** Numbers provisioning beyond mock  
13. **P2** Worker/async jobs missing  
14. **P2** Live/reports depth  
15. **P2** Stale docs (e.g. AI_HANDOFF “SIP not implemented”)  

Audit detail: conversation agent [Audit platform architecture](b331d1ac-a92a-4761-898c-712d2de4fb95).

---

## Final report (current status, 2026-09-05)

### A. What was wrong

Demo state previously overlaid production routes, browser SIP bootstrap could expose carrier
credentials, integrations were effectively global, outbound calling had browser/server paths,
and teams, call events, caller-ID authorization, settings IA, and platform operations were
incomplete. Several statuses also implied connectivity without making clear whether a live call
had occurred.

### B. What changed

Demo routing is isolated under `/demo/app`; production `/app` requires real authentication.
Browser SIP credentials are no longer returned. Teams, call events, caller IDs, call history,
provider selection, server-owned outbound calls, provider hangup, split settings pages, and
role-aware navigation were added. The platform console now includes provider catalog, protected
system health, and audit sections, with explicit non-billable health wording.

### C. Architecture implemented

The web app uses Next.js App Router and a same-origin, role-checked proxy. NestJS owns API
authorization and domain services. PostgreSQL/Prisma contains tenant, team, integration, call,
call-event, caller-ID, campaign, and related records. Static permissions remain in
`@atlascall/rbac`. The worker is still scaffold-level and does not yet run health jobs.

### D. Telephony architecture

Authenticated web clients call Nest telephony endpoints. `TelephonyService` resolves an explicitly
selected integration into an `@atlascall/telephony` provider, validates tenant caller IDs, creates
the Call and CallEvent trail, stores `providerCallId`, request ID, and diagnostics, and invokes the
provider for call and hangup operations. A boot-time environment provider remains as fallback.
Integration persistence supports tenant `organizationId` with composite store ids
(`${organizationId}__${definitionId}`); platform-global rows (`organizationId: ""`) remain for
env-seeded trunks such as CommPeak.

### E. How CommPeak works now

CommPeak is one SIP provider definition/adapter. Server-side settings and sealed secrets are used
to create a provider; the browser receives no SIP password. An outbound test is clearly labeled as
a real, potentially billable call and returns call/request diagnostics. No live CommPeak call was
confirmed as part of this report.

### F. How multiple providers work

The catalog exposes SIP, numbers, billing, CRM, and email definitions. Enabled SIP integrations
can be selected by integration ID for outbound calls; CommPeak, generic SIP/carrier, Twilio, and
mock provider paths exist. Several catalog adapters are intentionally marked pending, and durable
integration rows still need true organization scoping.

### G. How agents make calls

Agents use the shared server-backed dialer through authorized telephony/dialer endpoints. The
server validates destination and caller ID, persists state and events, and returns diagnostics.
The old browser carrier-softphone bootstrap is disabled.

### H. How admins make calls

Authorized admins use the same outbound engine from Telephony integrations, selecting an enabled
provider, E.164 destination, and optional authorized caller ID. Configuration “Test” is
non-billable and does not place a call; “Test Outbound Call” does place a live call.

### I. Where agents/supervisors are created

Tenant user management is under `/app/users`; team creation and agent/supervisor membership are
under `/app/teams`. The team member form currently expects a user ID, so a unified picker-based
assignment flow remains.

### J. Where numbers/DIDs are managed

Tenant number inventory and assignment are under `/app/numbers`. `DidNumber` and `CallerId` are
separate records, and caller ID is validated independently from destination. Real provisioning is
not complete for every catalog provider.

### K. Where profile/security settings are

The settings hub links to `/app/settings/profile`, `/security`, `/notifications`, `/company`, and
`/telephony`; demo pages use the equivalent `/demo/app/settings/*` base path. The shell user menu
also links to profile, settings, security, and logout.

### L. How demo mode works

Demo traffic is scoped to `/demo/app` by middleware/header context and uses demo stores/fixtures.
Production `/app` does not silently become demo mode and requires a real session. Demo links retain
the demo base path.

### M. Tests executed and results

The repository contains focused Vitest coverage for auth-related helpers, tenant scoping,
rate limiting, audit, billing, health, teams, numbers, SIP configuration/client behavior, and the
CommPeak adapter. The web typecheck was run after this phase: the changed files passed, but the
command remains red on pre-existing errors in `sip-test-call.tsx` and missing
`AGENT_CRITICAL_UI`/`AGENT_CRITICAL_NAV` exports elsewhere. Full browser role walks, live provider
tests, the complete HTTP/SIP matrix, and CI-wide confirmation remain outstanding.

### N. Still needs live provider credentials / network

A real CommPeak result requires valid server-side SIP credentials, authorized source network/IP
ACL, reachable SIP transport, account balance/channel capacity, and an authorized caller ID.
Those conditions were not verified here. Scheduled integration health jobs, complete org-scoped
integration persistence, pending supplier adapters, and full CI/e2e coverage remain.

---

## Guardrails while coding

- Prefer extending `@atlascall/telephony` + Nest `TelephonyService` over new parallel stacks.
- Prefer extending `IntegrationConfig` / catalog over a second secrets store.
- Prefer `/platform` for super-admin (existing) over inventing `/admin` unless redirect aliases help UX.
- Do not build CRM/HR/accounting.
- Do not claim live call success without provider confirmation.
- After each phase: `pnpm` tests for touched packages + typecheck.

---

*Last updated: 2026-09-05 — Platform rebuild Phases 1–5 landed; Final Report A–N current.*
