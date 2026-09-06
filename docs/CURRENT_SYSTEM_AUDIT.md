# Current System Audit — ChezRelais AK / AtlasCall

**Created:** 2026-09-06  
**Workspace:** `C:\Users\Admin\Desktop\SuperProject` (`tinikneyy/atlascall`)  
**Sources:** `PLATFORM_FULL_REVIEW.md`, progress docs, live source code, telephony path trace, live-mode fake search  
**Rule:** Checkboxes in progress docs do **not** mean production-quality. Status below is from code + runtime evidence.

---

## 0. Executive verdict

| Dimension | Verdict |
|-----------|---------|
| Architecture direction | Keep modular monolith (Next + Nest + worker + Prisma). Do not replace. |
| Product honesty (LIVE) | **Partial.** UI demo mostly gated; **server defaults can still fake telephony/recordings**. |
| Outbound SIP signaling | **Partial.** REGISTER works (TCP). INVITE authenticates then CommPeak returns **SIP 503** for Kosovo test destinations — account/routing, not Atlas crash. |
| Agent talk path (mic ↔ callee) | **Missing.** Server INVITE has placeholder SDP; no RTP/WebRTC bridge to agent. Softphone dialMode forced to `server` in LIVE. |
| Billing / compliance / RBAC | **Substantial** on paper; must re-verify with tenant-isolation + fail-closed dial tests. |
| Progress doc `[x]` items | Treat as “exists”, not “proven E2E under load / adversarial roles”. |

**Highest risk right now:** LIVE mode can dial through `MockTelephonyProvider` (default/fallback), agent UI claims phone “connected” without SIP health, recordings claim audio with silent WAV, CommPeak INVITE fails with opaque **503**, and agents cannot hear or speak on real calls.

---

## 1. Package / app map

| Path | Role | Actual status |
|------|------|---------------|
| `apps/web` | Next.js UI + BFF | Large surface; demo/real split mostly cookie-gated |
| `apps/api` | NestJS + Fastify API | Core business logic; telephony + wallet + dialer |
| `apps/worker` | Background jobs | Webhook retry, recording purge — not full dialer engine |
| `packages/telephony` | Provider adapters + SIP UA | CommPeak TCP REGISTER OK; INVITE 503; mock default |
| `packages/billing` | Plans / quotes | Logic package; Stripe honesty exists |
| `packages/compliance` | Eligibility engine | Real rules; dialer uses them; free test-call path partial |
| `packages/numbers` | DID catalog | Mock catalog possible via `ALLOW_DEMO_NUMBERS` |
| `packages/rbac` | Roles/permissions | Matrix exists; API must stay SoT |
| `packages/integrations` | Catalog + secrets | CommPeak settings persist |
| `packages/config` | Env schema | Defaults `TELEPHONY_PROVIDER=mock` — **dangerous** |
| `packages/types` | Shared types | OK |
| `design-preview/` | Design sandbox | Not production |

---

## 2. Master audit table

| AREA | CURRENT IMPLEMENTATION | ACTUAL STATUS | BUGS | RISK | MISSING | REFERENCE | PRIORITY | PROPOSED FIX |
|------|------------------------|---------------|------|------|---------|-----------|----------|--------------|
| Outbound call path | Browser → Next BFF → `TelephonyService.placeOutbound` → CommPeak INVITE | Signaling partial; media absent | SIP 503 after auth; async INVITE; in-memory live map | **P0** | Media bridge, durable call state, structured SIP codes | OmniLeads / Wazo calld / SIP.js | P0 | Fail-closed mock; durable CallEvent; CommPeak account CLI/tech-prefix; media plan |
| Call identity | `callId` / `providerCallId` / `requestId` on Call | Improved (DB id reused as SIP Call-ID) | Dialer may create provisional + second Call | **P0** | Single Call SoT per attempt | Wazo | P0 | Stop duplicate Call rows; lease one id |
| Status poll | `GET /telephony/test-call/:id` | Fixed Unknown call | Multi-instance / restart loses Map | **P1** | Redis/DB phase sync | Wazo events | P1 | Persist phase from SIP events |
| Mock in LIVE | Default + boot fallback to Mock | **Dangerous** | Fake success without carrier | **P0** | Explicit TEST MODE banner | — | P0 | Production refuse mock unless `ALLOW_MOCK_TELEPHONY` |
| Softphone / mic | Diagnostics + `MEDIA_BRIDGE_ARCHITECTURE.md`; LIVE `dialMode: server` | Design only | No talk path | **P0** | Secure WebRTC session / gateway | SIP.js / RTPEngine | P0 | Architecture doc + NOT_SUPPORTED media-session |
| Empty telephony errors | Classifier + EMPTY_UPSTREAM BFF | Better than before | Still generic “empty error” paths; 503 empty reason | **P0** | Full structured error contract | — | P0 | Expand codes + operatorAction + retryable |
| Compliance pre-dial | `PreDialGateService` on dialer / lead dial / test-call | Shared gate | Free test without lead still skips consent (honest note) | **P1** | One gate for all outbound | VICIdial | P1 | Shared PreDialGate |
| Emergency stop | Org flag + stop running campaigns + PreDialGate | Durable | — | **P1** | Banner + audit | — | P1 | Shipped |
| Wallet reserve/settle | Reserve on place; settle hangup/fail/poll/wrap-up | Better | — | **P1** | Provider webhooks if added | — | P1 | Terminal settle unified |
| Agent Desktop | Rich UI; mixed demo seeds | Partial | Demo lead/KPI flash; notes localStorage; fake reconnect | **P1** | Real presence + media controls | OmniLeads / Chatwoot | P1 | Empty until API; wire notes |
| Autodialer | Hopper + durable leases (`leaseExpiresAt` / CAS claim) | Better | Race fixed; Redis optional later | **P1** | Worker reclaim job | VICIdial / GOautodial | P1 | Durable hopper leases shipped |
| Campaigns | CRUD + assignment + hours | Partial | Preflight was inline | **P1** | `CampaignPreflightService` | OmniLeads | P1 | Structured BLOCKED codes shipped |
| Emergency stop | Spec’d | Incomplete / UI risk | Must be real global | **P1** | Persist + banner + audit | — | P1 | PlatformSetting + dial gate |
| Live wall | API + UI | Partial | Listen/Coach/Transfer no-ops; polling | **P2** | Push (WS/SSE); hide unsupported | OmniLeads | P2 | Real presence feed |
| Call history | Prisma Call + events | Partial | Event completeness gaps | **P1** | Filters, idempotent ingest | — | P1 | Event SoT UI |
| Recordings | Model + stream | **Dishonest** | Silent WAV + always hasAudio | **P0** | Real provider ingest | Asterisk | P0 | Fail closed if no file |
| Leads | CRUD/import/export | Substantial | Duplicate/merge incomplete | **P2** | Timeline / merge | Twenty / Espo | P2 | CRM ops model |
| Callbacks | Model + UI | Partial | TZ/DST | **P2** | Robust scheduler | VICIdial | P2 | Explicit timezone |
| Scripts | Option D intended | Partial | LIVE fallback to localStorage | **P1** | Version on Call | — | P1 | Fail closed |
| Sales | API + flag | Partial | Must stay empty without data | **P2** | Disposition→deal | Twenty | P2 | Wire dispositions |
| Reports | Live queries claimed | Mixed | Demo KPIs gated | **P2** | Prove empty ranges empty | — | P2 | Query-only charts |
| Billing / Stripe | Manual approval queue | Good honesty pattern | Stripe optional | **P1** | Keep fail-closed | — | P1 | Continue |
| Notifications | DB-backed | Partial | Event coverage | **P2** | Navigate on click | Chatwoot | P2 | Event catalog |
| Support | API + UI | Partial | Was in-memory historically | **P2** | Prove Postgres-only | Chatwoot | P2 | Audit |
| Platform console | Large tabs | Partial | No true Command Center | **P2** | Broken/affected/can-call | — | P2 | Ops dashboard |
| Doctor / health | Health endpoints | Partial | Weak SIP/media diagnostics | **P0** | Mic/WebRTC/SIP doctor | — | P0 | Diagnostic runbook + UI |
| Auth / RBAC | JWT + permissions | Substantial | Need matrix tests | **P1** | Role E2E matrix | — | P1 | Automated matrix |
| Tenant isolation | Org scoping | Claimed | Need adversarial IDOR tests | **P0** | Continuous tests | — | P0 | Security phase |
| i18n | en/fr/sq | Incomplete | Hardcoded strings remain | **P2** | CI fail on missing | — | P2 | Audit |
| Design system | CSS modules / mixed | Weak | Clutter, inconsistent states | **P2** | Shared primitives | Twenty / Chatwoot | P2 | Design tokens |
| Mobile | Partial audits | Incomplete | Agent controls | **P2** | Breakpoints matrix | — | P2 | Dedicated layouts |
| Performance | Known slow/blank history | Unknown measured | Waterfalls / cold start | **P1** | Metrics doc | — | P1 | Measure + fix |
| Worker / jobs | DB poll jobs | Partial | Dialer not job-driven | **P1** | Retry/DLQ UI | — | P1 | Job admin |
| Open-source reuse | References in docs | No formal license audit file yet | Copy risk | **P1** | `OPEN_SOURCE_REFERENCE_AUDIT.md` | Listed repos | P1 | Study + document only |

---

## 3. Traced workflows (reality)

### 3.1 Outbound call (LIVE)

```
UI (agent / autodialer / Dialer)
  → /api/telephony/test-call OR /api/proxy/dialer/*
  → Nest DialerService (compliance) and/or TelephonyService.placeOutbound
  → Call row + wallet reserve
  → CommPeak REGISTER (TCP) → INVITE
  → poll status / hangup → settle
```

**Observed prod:** REGISTER 200; INVITE 100 → digest → **503**. No agent RTP. Status poll fixed (no longer `Unknown call`).

### 3.2 Microphone / softphone

- LIVE: `sip-config` returns `dialMode: "server"` — browser sip.js dial not used.
- No first-class `getUserMedia` diagnostic UI.
- Agent `phoneStatus` defaults to `"connected"`; reconnect timer can fake connected.

### 3.3 Lead → call → disposition

- Dialer path creates Call + wrap-up endpoints exist.
- Duplicate Call risk (provisional + placeOutbound).
- Disposition → sales wiring incomplete/flagged.

### 3.4 Billing transaction

- Reserve / settle / release present with ledger intent.
- Stripe top-up waits for webhook + platform approval (honest).
- Settlement not unified on all provider webhook terminals.

### 3.5 Campaign Draft → Running

- Campaign CRUD + hours + assignment exist.
- `CampaignPreflightService` returns structured BLOCKED codes (`CAMPAIGN_NOT_READY` + `codes[]`).

### 3.6 Recording create → play

- Stream can return **silent WAV** while claiming audio — **LIVE honesty violation**.

### 3.7 Notification / support

- Notification center LIVE uses API.
- Support LIVE uses API (demo empty). Historical in-memory risk must stay gone.

---

## 4. Fake / demo leakage (summary)

See also upcoming `docs/LIVE_MODE_FAKE_FEATURE_AUDIT.md` (detailed file list).

**Must isolate or remove from LIVE:**

1. Default / fallback `MockTelephonyProvider`
2. Silent recording playback + `hasAudio: true`
3. Agent reconnect / default connected without health
4. Twilio demo TwiML URL default
5. Seed/demo repair on production boot
6. Softphone / scripts / notes localStorage as business SoT
7. Live wall Listen/Coach/Transfer no-ops presented as actions
8. Agent first-paint demo lead/stats

---

## 5. Telephony diagnostic (current)

| Check | Result |
|-------|--------|
| API health | OK on Render when awake |
| SIP REGISTER TCP | Healthy with account `9z6eosso` |
| SIP INVITE to `+38344425648` | **503** after digest (CommPeak reject / routing / CLI / plan) |
| Agent media | Not implemented |
| Structured error | Partial (`provider_unavailable` / SIP 503) |
| CommPeak portal | Operator must check Failed SIP Calls, Allowed Caller IDs, tech prefix, balance |

---

## 6. Immediate execution plan (aligned to mandate phases)

| Phase | Focus | First concrete work |
|-------|--------|---------------------|
| **0** | This audit | Done in this file |
| **1** | Fail-closed LIVE + blank/error cleanup | Mock refuse; empty error contract; agent connected honesty |
| **2** | Call-state architecture | Single Call id; persist SIP phases; structured errors |
| **3** | Mic / WebRTC diagnostics | Doctor panel + Test mic/speakers (no SIP password in browser) |
| **4** | Real calling | CommPeak CLI/tech-prefix config; media architecture decision |
| **5+** | Agent / hopper / campaigns / … | After P0 telephony honesty |

---

## 7. Definition of done reminder

A feature is **not** done when:

- route exists
- button exists
- mock succeeds
- build passes

It is done when E2E behavior is tested (mock scenarios explicit; LIVE never pretends).

---

## 8. Next actions taken after this document

1. ~~Write `docs/LIVE_MODE_FAKE_FEATURE_AUDIT.md`~~
2. ~~Fail-closed mock telephony in production~~
3. ~~Expand structured telephony errors (retryable, actions)~~
4. ~~Fix agent phone-connected honesty + start mic diagnostic shell~~
5. ~~Recording `hasAudio` honesty~~
6. ~~Single Call id (dialer → placeOutbound); no superseded orphans~~
7. ~~Live wall Listen/Coach/Transfer hidden as unsupported~~
8. ~~Agent LIVE empty first paint~~
9. ~~CampaignPreflight + PreDialGate~~ · ~~hopper leases~~ · ~~media bridge design~~ · ~~emergency stop~~ · ~~wallet terminal settle~~ — next: Asterisk/LiveKit media MVP or RBAC matrix tests
10. Do not claim CommPeak 503 “fixed” until portal evidence shows route success
