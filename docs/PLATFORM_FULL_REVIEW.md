# ChezRelais AK / AtlasCall — Full Platform Review

**Created:** 2026-09-06  
**Purpose:** One file for you to read slowly. It captures what we talked about, the product specification, every module, every major function, who can use it, what is built, and where to improve.  
**Product names:** Internal/engineering name **AtlasCall**. Public brand **ChezRelais AK**. Live app: https://www.chezrelaisak.online/app/  
**GitHub:** private repo `tinikneyy/atlascall` — workspace is **only** `C:\Users\Admin\Desktop\SuperProject` (never mix with `assolution`).  
**Baseline spec:** `SPEC.md` (the original PDF). Commercial SaaS track: `docs/SAAS_PRODUCT.md`. Platform SaaS build spec: `docs/CALL_CENTER_PLATFORM_MASTER_PROMPT.md`. Rebuild mandate: `docs/PLATFORM_REBUILD_MASTER.md`.

> How to use this file: go module by module. Tick `[ ]` items you want improved. Write notes in the “Your notes” lines. This is a review workbook, not a claim that everything is finished.

---

## 0. How to review this file

1. Read **§1–§4** first (what the product is, rules, what we decided).
2. Then walk **§8 Modules** one by one. For each module, ask: *Do we still need this? What is missing for a real call center? What should we never build?*
3. Then read **§9 Spec features that are not modules** (health, backups, doctor, AI, etc.).
4. Then **§10 Do not build** so we do not grow into a PBX / Zendesk / ERP by accident.
5. Fill **§11 Open decisions** when you are ready — those need your business choice.

---

## 1. What this product is

A **real outbound sales call-center platform**, not a mockup:

- One browser control panel (web app + agent desktop)
- Browser-adjacent calling (server-owned telephony; SIP secrets never in the browser)
- CRM-style leads, campaigns, autodialer, callbacks, recordings, sales
- Compliance engine (France first: consent / suppression / calling hours **before** dial)
- Multi-tenant SaaS: **you** are Global / Super Admin; customers are tenants (call-center companies)
- Sellable like Kavkom-class products: **subscriptions + included VoIP numbers + usage**
- Also self-hostable (bring your own SIP)

**First market:** France (compliance / numbers), **not** the UI language.  
**UI languages:** English (default), Albanian (`sq`), French (`fr`).  
**Initial scale:** ~5 agents; architecture must scale later.  
**Honest rule:** never claim a live SIP call succeeded unless the provider confirmed it.

### Who uses it

| Who | Role in software | Job |
|-----|------------------|-----|
| You (ChezRelais AK operator) | `PLATFORM_SUPER_ADMIN` | Create customers, plans, wallets, providers, audit, health |
| Call-center owner | `TENANT_ADMIN` | Users, teams, campaigns, leads, numbers, billing of their org |
| Floor manager | `SUPERVISOR` | Live wall, recordings/QA, reports, coach agents |
| Caller | `AGENT` | Desktop, autodialer, own leads/callbacks/calls |
| Reports-only | `VIEWER` | Live/calls/recordings/reports/billing view — no dial, no mutate |

---

## 2. Non-negotiable rules (from spec + our chats)

1. Do not reinvent mature telephony. Integrate carriers behind a `TelephonyProvider` adapter.
2. Keep the web app separate from the telephony engine. Never hardcode CommPeak / Twilio / one CRM as “the” system.
3. **Compliance is evaluated before the call.** Sequence: lead → normalize number → campaign rules → suppression → consent → calling hours → attempt limits → agent eligible → telephony healthy → **then** CALL. Unknown = **do not call**.
4. No caller-ID spoofing, no carrier-limit bypass, no auto-dial of suppressed numbers, no stealth monitoring, no fake success.
5. No secrets in Git. SIP passwords never reach the browser.
6. Every destructive / financial action needs confirmation, authorization, audit, and a safe failure mode.
7. Test before claiming done. User was explicit after the autodialer 500: **always test, find bugs, fix bugs**.
8. Work **only** in SuperProject / `tinikneyy/atlascall`. Do not touch other Desktop projects.
9. Demo is a **separate environment** (`/demo/app`), not a banner pretending production is a demo.
10. Billing never overrides compliance. Empty wallet / unpaid / suspended org → no dial.
11. Three different number concepts: **destination** (who we call) ≠ **caller ID** (what we present) ≠ **purchased DID** (inventory we own).
12. Same dialer engine for Agent **and** Admin. One outbound path: browser → our API → TelephonyService → provider.

Illegal / out of spec (never implement): spoofing, fraud, evasion of telecom rules, automatic dialing of DNC, credential theft.

---

## 3. Everything we talked about (conversation log)

This is the product conversation from 27 Aug 2026 through 6 Sep 2026, grouped by topic so you can re-read intent. Routine “continue / keep going” messages are folded into the phase they belonged to.

### 3.1 Start — the PDF is the baseline, not a ceiling (27 Aug)

You attached the full product PDF (`SPEC.md`). Instructions:

- Build the **actual** product, not a tutorial.
- Use senior judgment: if a tech is outdated, abandoned, insecure, or a better OSS exists, **change it** and document PDF vs recommendation vs why.
- Research first (VICIdial, Asterisk, FreePBX, EspoCRM, SIP.js, JsSIP, GitHub dialers).
- Then implement phase by phase. Do not stop for permission on routine engineering.
- Only ask you for credentials, paid services, or real business choices.

You then said: **connect to GitHub**, **don’t ever stop**.

### 3.2 Sell it like Kavkom (27 Aug)

After foundation work, you asked to:

- Fully test everything
- Learn from other GitHub repos
- Make frontend launch-ready
- **Subscriptions** so you can sell it
- **VoIP numbers included** in the software (Kavkom-style)

Engineering result: `@atlascall/billing`, `@atlascall/numbers`, marketing site, plans (Starter / Growth / Scale / Enterprise), DID inventory, Stripe scaffold. Self-host path kept.

### 3.3 Suppliers later — admin ready now (27 Aug)

You will integrate Telnyx / OVH / Twilio / etc. **later**. Admin panel must already exist so you only paste API keys. Catalog + sealed secrets store + Integrations UI.

### 3.4 Never mix `assolution` (27 Aug)

You asked whether SuperProject was mixed with another Desktop project. Rule locked: **only SuperProject**, GitHub account **tinikneyy**, repo **atlascall**.

### 3.5 France is the market, not the language (27 Aug)

You asked why everything was “only France”. Clarified: France = first **compliance / DID** market. UI must be **English default + Albanian + French**, every string translatable. You later reported language switcher still showing English — that became a standing quality bar: **no leftover untranslated copy**.

### 3.6 “Too few modules / I want the autodialer / I want to tour everything” (27 Aug)

You wanted to **see the full product inside**: autodialer, test a paid-looking number, try every screen. Test DID `+33184990042` marked paid for UI tour only — **no real call** until a purchased number + SIP.

Then autodialer 500’d (`next/headers` imported into a client bundle). You said: **always test yourself before handing work over**.

### 3.7 Handoff file for other AIs (28 Aug)

You asked for a markdown so the next AI knows the job and the chat. That became `docs/AI_HANDOFF.md`. **This file (`PLATFORM_FULL_REVIEW.md`) is the human review version.**

### 3.8 Design, speed, buttons, 404s (28 Aug)

Repeated feedback:

- Admin panel **looks terrible** — invest heavily in UI/UX
- App **very slow**, sometimes blank
- **Buttons not clickable**
- Deep test, then **vulnerability test**
- Learn speed patterns from GitHub
- Add modules competitors have that we lack
- VoIP numbers path must work **when APIs are added**
- 404 pages / extremely slow loads
- Keep frontend + backend always running while developing
- Language switcher still incomplete (FR / SQ)

### 3.9 Deploy: Vercel + Render (30 Aug)

You implemented a lot locally, then needed deploy. You could not deploy (errors). You asked the agent to use Vercel / Render APIs, **without mixing other projects**. Node 24.x. Questions about `DATABASE_URL`. Health showed API up but **Postgres/Redis unreachable** on the host until those services were wired.

### 3.10 Super Admin must own the platform (30–31 Aug)

Long QA / RBAC / i18n master task. Then you were explicit:

> You must see your profile, change password, see clients, change client passwords/emails, see registration data, **approve or reject** signups. Without your approval they are not approved. You are the super admin who manages everything.

Registration approval queue, platform users, force password reset, impersonation (later built as time-boxed support login) all come from this.

### 3.11 GitHub research command + “all of them” (31 Aug)

You pointed at  
`ATLASCALL — GITHUB OPEN-SOURCE RESEARCH + FULL PRODUCT AUDIT + IMPLEMENTATION COMMAND.md`  
(saved in repo as `docs/GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md`).

Locked product choice: **agent scripts = Option D** (personal copy per agent/campaign, editable during the call, supervisor can reset to master).

You said research GitHub first, collect missing features, then **start Phase 1 and continue all 10 phases** so when you add API keys everything works. Later: “you found fewer features than I wanted — look at the **same modules** in other repos and steal the better UX/code patterns.”

Then a **research-only** CEO blueprint (no code), then “think you are the CEO and **implement**.” Then continue MVP, fix leftover work.

Marketing landing: too many photos, look bad; must be **100% mobile responsive**; subscriptions need friendlier illustration; then an adversarial QA/security/UX/telephony audit markdown.

### 3.12 Auth pain on localhost (31 Aug)

Seed admin credentials requested. Bugs: `useDictionary` outside AppShell; “Authentication service unavailable” while API cold-started. You were on `http://localhost:3000/login`.

### 3.13 Snyk (31 Aug)

You asked how Snyk works here, ran `/snyk-fix`, then asked to commit and check Vercel + database deploys.

### 3.14 Mobile + design + domain + brand (2–3 Sep)

- Whole check: **mobile responsiveness + admin panel design**, then push.
- Domain: publish **frontend only on Vercel**.
- Brand: **ChezRelais AK**, contact `admin@chezrelaisak.online`, support page.
- “Be more creative” on branding.
- Fix backend too (Render API).

### 3.15 Platform rebuild + real telephony (5–6 Sep)

`docs/PLATFORM_REBUILD_MASTER.md` became the rebuild source of truth:

- Isolate demo from production
- Provider-agnostic telephony; **CommPeak is the first adapter**, not the product
- Teams, call history, caller IDs, settings split, role dashboards
- Never fake live SIP success

You hit: *“Telephony API returned an empty error (often a cold start or SIP timeout). Wait 30s and retry.”* That is a real-ops problem (Render cold start + UDP/TCP SIP), not a UI toast to hide.

### 3.16 This review file (6 Sep)

You asked to dump **everything we talked about + every module + the product spec** into a markdown you can review slowly for improvements. This document.

---

## 4. Locked product decisions (do not re-debate unless you change them)

| # | Topic | Decision |
|---|--------|----------|
| D001 | Name | AtlasCall internally; **ChezRelais AK** public |
| D002 | Shape | Modular monolith: Next.js web + NestJS API + worker |
| D003 | API | NestJS + Fastify (not Next-only backend) |
| D004 | Telephony | Asterisk/ARI optional later; **adapters now** (Mock, CommPeak, Twilio, generic SIP). VICIdial optional, never forked in-repo (AGPL) |
| D005 | CRM | Built-in pipeline; EspoCRM optional adapter (AGPL) |
| D006 | France law | **Consent-first** (Bloctel ended 2026-08-11). Internal DNC still mandatory |
| D007 | Softphone | SIP.js if/when browser WebRTC returns; **today outbound is server-owned** so SIP password is not in the browser |
| D008 | Proxy | Caddy for self-host; Vercel (web) + Render (API + Postgres) for hosted |
| D009 | Git | Private GitHub `tinikneyy/atlascall` |
| D010 | Compliance timing | Eligibility stub **before** any real dial path |
| D011–D012 | SaaS | Hosted SaaS with seats + DIDs + minutes is first-class; Stripe + wallet + packages |
| D013 | Suppliers | Config-first Integrations catalog; paste keys later |
| D014 | i18n | `en` default, `sq`, `fr` |
| D015 | Demo | Full product tour; isolated `/demo`; honest “not a live call” |
| Scripts | **Option D** | Personal script copy beside the call; supervisor can reset to master |
| Support | Tenant → platform inbox | Not a Zendesk clone, not a customer chat widget |
| Predictive dialing | Do **not** fake it | Only if telephony actually supports it safely |
| Money | Cents wallet; milli-cents/min rates | Wallet ledger is source of truth; invoices are statements |
| Impersonation | 20-minute access JWT | Audited; cannot mutate wallet/API keys while impersonating |
| Maintenance | Platform setting | Blocks tenant login; only platform super admin can turn it off |
| VIEWER | Reports-only | Seats quota still applies |
| Reseller | `orgKind` + parent org | Resellers cannot nest |

Sources: `docs/DECISIONS.md`, `docs/SAAS_PRODUCT.md`, `docs/CALL_CENTER_PLATFORM_IMPLEMENTATION_PROGRESS.md`.

---

## 5. Architecture (what sits where)

```
Internet
  → Vercel: apps/web (Next.js App Router)   https://www.chezrelaisak.online
  → Render: apps/api (NestJS + Fastify)
       → PostgreSQL + Prisma
       → Redis (optional; many jobs currently DB-polled)
       → apps/worker (BullMQ scaffold + recording purge / webhook retry)
       → packages/telephony  → CommPeak | Twilio | Mock | Generic SIP
       → packages/compliance → fail-closed eligibility
       → packages/billing    → plans, entitlements, wallet
       → packages/numbers    → DID catalog / providers
       → packages/rbac       → roles + nav
       → packages/integrations → supplier catalog + sealed secrets
```

**Ownership chain**

```
Platform → Tenant (Organization) → Integration → Numbers / Caller IDs
         → Campaigns → Users / Teams → Calls / CallEvents
```

**Critical dial path (must stay this way)**

Browser Dialer (agent or admin)  
→ App API (authz, validation, audit, wallet reserve, compliance)  
→ TelephonyService (generic)  
→ Provider registry (selected integration)  
→ SIP/media (no raw SIP in UI)

---

## 6. Roles — who may do what

### Agent

**May:** agent desktop, autodialer, own callbacks, working leads, own call history, support ticket, own settings/profile.  
**Must not:** live wall, recordings, reports, users, billing, DIDs, compliance admin, campaign admin.

### Supervisor

**May:** live wall, recordings + QA, reports, leads, callbacks, campaigns/scripts (view), agent desktop (coach/fill-in), teams.  
**Must not:** user/seat admin, billing, DID assignment, compliance settings, platform console.

### Tenant admin

**May:** everything supervisor can, plus users, teams, campaigns, scripts, sales, numbers, integrations (tenant-scoped), billing view, compliance, settings.  
**Must not:** create other tenants; edit **platform-global** trunks/secrets that are not theirs.

### Platform super admin

**May:** tenants, plans, wallets, rates, flags, vouchers, invoices approval, providers, audit, health, maintenance, support impersonation.  
**Must not:** clutter day-to-day agent nav as if they were a floor agent (console stays `/platform`).

### Viewer

Read live / calls / recordings / reports / billing. No dial, no mutations.

Seed logins (override with `SEED_*_PASSWORD` in production):

| Role | Email | Default password |
|------|-------|------------------|
| Platform | `admin@atlascall.io` | `AtlasAdmin2026!` |
| Tenant admin | `tenant@demo-atlascall.io` | `TenantAdmin2026!` |
| Supervisor | `supervisor@demo-atlascall.io` | `Supervisor2026!` |
| Agent | `agent@demo-atlascall.io` | `AgentUser2026!` |

---

## 7. Module map (current product)

Sidebar groups (tenant admin): **Operations → Calling → Data → People → Telephony → Insights → Account**.

| # | Module | Route | Roles (typical) | Spec origin |
|---|--------|-------|-----------------|-------------|
| 1 | Dashboard | `/app` | all | SPEC §10 |
| 2 | Agent Desktop | `/app/agent` | Agent, Supervisor, Admin | SPEC §12–14, §72 |
| 3 | Autodialer | `/app/autodialer` | Agent, Admin | SPEC §22–24 |
| 4 | Live wallboard | `/app/live` | Supervisor, Admin | SPEC §11 |
| 5 | Calls | `/app/calls` | Agent (own) / Supervisor+ | SPEC §29 |
| 6 | Callbacks | `/app/callbacks` | Agent, Supervisor, Admin | SPEC §25 |
| 7 | Leads | `/app/leads` | Agent (limited), Supervisor, Admin | SPEC §15–18 |
| 8 | Campaigns | `/app/campaigns` | Supervisor (view), Admin | SPEC §19–21 |
| 9 | Scripts | `/app/scripts` | Supervisor, Admin | SPEC §74–75, §139 |
| 10 | Teams | `/app/teams` | Supervisor, Admin | SPEC §7, teams |
| 11 | Users | `/app/users` | Admin | SPEC §7, §36–37 |
| 12 | Sales | `/app/sales` | Admin | SPEC §26–28 |
| 13 | Reports | `/app/reports` | Supervisor, Admin, Viewer | SPEC §31–32, §135–136 |
| 14 | Recordings | `/app/recordings` | Supervisor, Admin, Viewer | SPEC §30, §66, §73 |
| 15 | Numbers / Caller IDs | `/app/numbers` | Admin, Platform | SPEC §43–44 |
| 16 | Integrations / Telephony | `/app/integrations` | Admin (tenant), Platform | SPEC §33–35, §44 |
| 17 | Billing | `/app/billing` | Admin, Viewer (view) | SaaS + SPEC §134 |
| 18 | Compliance | `/app/compliance` | Admin, Platform | SPEC §39–42 |
| 19 | Settings | `/app/settings/*` | all (scoped) | SPEC §8, §58 |
| 20 | Support | `/app/support` | Agent+, Platform inbox | SPEC support / Chatwoot-lite |
| 21 | Auth | `/login` `/signup` `/forgot-password` | public | SPEC §36–37 |
| 22 | Platform console | `/platform` | Platform only | SaaS master spec |
| 23 | Status / Health | `/health` | all (detail varies) | SPEC §45–46, §101–102 |
| 24 | Marketing site | `/` | public | SaaS C5 |
| 25 | Notifications | shell bell | all | SPEC §53 |

Older per-file notes live under `docs/MODULES/` (some pages there still describe Aug demo wiring; **prefer this file + live app** for current truth).

---

## 8. Every module — functions, spec, status, improvements

For each module: **Purpose → Functions (what it should do) → Who → Built vs gap → Improvement questions.**

Status legend used below:

- **Live:** API + UI + auth, usable in real mode (may still need polish)
- **Partial:** some of API/UI/enforcement missing or demo-backed
- **Demo/stub:** screen exists; data or engine is simulated
- **Spec only:** specified, little or no product surface yet

---

### 8.1 Dashboard — `/app`

**Purpose:** First screen after login. Orient the person for their role. Not one giant mashup.

**Functions (spec)**

- KPIs: agents online / on call / available, calls today, answered, no-answer, busy, callbacks, appointments, sales, revenue, conversion
- Charts: calls/hour, answers/hour, talk-time, sales/day, conversion, agent comparison, campaign comparison
- Live snapshot: agent status, campaign, current lead, duration, disposition
- Quick links into the modules that role actually uses
- Role-specific: Platform sees tenants/health; Admin sees org ops; Supervisor sees team; Agent sees personal stats/leads

**Who:** All roles (content differs).

**Built:** Role-aware quick links; live summary loading/empty/error. Decorative charts **demo-only**. Platform overview KPIs exist on `/platform`.

**Gaps / improve**

- [ ] Wire real aggregates (no fake charts in live)
- [ ] Agent landing = “start shift / go to desktop”, not admin KPIs
- [ ] Low-balance / SIP down / emergency-stop banners
- [ ] Performance: first load < 2s after cache (spec §86) — historically slow; still a review item

**Your notes:** ________________________________

---

### 8.2 Agent Desktop — `/app/agent`

**Purpose:** The agent’s only workplace during a call. Hide Asterisk/SIP/Postgres. One screen: lead + phone + script + notes + disposition.

**Functions (spec §12–14, §72)**

- Phone status: CONNECTED / CONNECTING / DISCONNECTED / ERROR; reconnect; auto-retry; supervisor notify if configured
- Call controls: Call, Answer, Hang up, Mute, Hold, Resume, Transfer, Warm transfer, DTMF keypad, Pause dialing
- Display: call status, caller ID, lead, campaign, timer, connection state
- Current lead + next lead preview
- Script (Option D: personal copy beside call; variables `{{first_name}}` etc.)
- Notes **for this call** (distinct from lead notes)
- Disposition → save to API + update lead; schedule callback; create sale
- My stats: calls today, connected, talk time, callbacks, appointments, sales, conversion
- Daily/weekly targets (manager-set)
- Ready / Not-ready + **break codes**; dial blocked when paused/offline
- Wrap-up (ACW) min/max timer
- Training / sandbox: demo numbers only
- Graceful SIP loss: “Phone connection lost. Reconnecting…” — do not crash the app
- Keyboard: critical call controls accessible

**Who:** Agent (primary). Supervisor/Admin for coaching or fill-in.

**Built:** Shared server-backed Dialer; presence/break codes on API; assignment of SIP trunk + Caller ID per user; agent sees dial defaults. Call state UI still mixed with simulation in places. Script panel exists; Option D personal copy **not complete**.

**Gaps / improve**

- [ ] Disposition + notes persist every time (no local-only)
- [ ] Option D personal script + supervisor reset
- [ ] Mute/hold/transfer/DTMF against real provider (not toasts)
- [ ] Next-lead preview (preview dial mode)
- [ ] Device selector (mic/speaker) when WebRTC returns
- [ ] Honest status if provider is mock vs live

**Your notes:** ________________________________

---

### 8.3 Autodialer — `/app/autodialer`

**Purpose:** Run a campaign queue: preview / progressive (predictive only if real and compliant).

**Functions (spec §22–24, §79)**

- Modes: Manual, Preview, Progressive; Predictive **only if** platform supports it safely — **never fake**
- Campaign must be **Running** to dial
- Hopper: lead, campaign, priority, assigned agent, attempts, next attempt, eligibility, **reason if blocked**
- Before each dial: suppression, hours, campaign state, agent availability, lead status, attempt limits, telephony health, wallet/quota
- Duplicate-call lock (same lead)
- Retry engine: no-answer / busy / voicemail delays; DNC permanent; interested off auto-dial; callback scheduled
- Pause / resume queue; skip lead
- Concurrency cap per campaign — never unlimited
- Smart queue optional: priority, due callback, assignment — **never overrides compliance**
- Emergency stop is **not** here; it is global (see Campaigns)

**Who:** Agent, Tenant admin.

**Built:** UI for queue/session; backend dial with compliance + pre-auth on API; hopper model exists (`DialerHopperEntry`). Dial modes in UI can still be cosmetic. Predictive must stay labeled unavailable unless engine exists.

**Gaps / improve**

- [ ] Durable hopper (DB/Redis) that survives crash
- [ ] Enforce RUNNING campaign in UI + API
- [ ] Retry rules per disposition, editable on campaign
- [ ] Pause reasons + wrap-up from this screen
- [ ] Remove any `setTimeout` “fake ring” in live mode

**Your notes:** ________________________________

---

### 8.4 Live wallboard — `/app/live`

**Purpose:** Floor management. Real-time, not a screenshot.

**Functions (spec §11)**

- Columns: Agent, Team, Status, Campaign, Lead, Call start, Duration, Disposition
- Statuses: Offline, Available, Ringing, On Call, After Call Work, Break, Training, Paused
- Transport: WebSocket/SSE — **do not poll every second** if WS exists
- Filter by team / campaign
- Optional later (legal gate): listen / whisper / barge — **not** in MVP unless you say so

**Who:** Supervisor, Admin, Viewer. **Not** Agent.

**Built:** Wallboard UI + summary tiles; often timer-simulated. Presence API exists. No real WS push yet.

**Gaps / improve**

- [ ] SSE/WebSocket agent + call events
- [ ] Team-scoped supervisor view (not whole org)
- [ ] Click agent → call / recording / force-logout (platform/admin)
- [ ] Empty/error states when telephony down

**Your notes:** ________________________________

---

### 8.5 Calls (history) — `/app/calls`

**Purpose:** Searchable CDR. Every call is a business record.

**Functions (spec §29)**

- Fields: Call ID, lead, agent, campaign, number, start, end, duration, direction, status, disposition, recording, notes
- Filters: date, agent, team, campaign, disposition, phone, lead, duration
- Event trail: started / ringing / answered / ended / dispositioned (idempotent event IDs)
- Link to recording, lead, campaign
- Export CDR CSV (permission + reason in spec for PII exports)

**Who:** Agent sees own; Supervisor/Admin/Viewer see team/org.

**Built:** `/app/calls` + CallEvent + `providerCallId`; hangup talks to provider then DB; reports CDR CSV; request IDs on outbound ops.

**Gaps / improve**

- [ ] Full filter builder + saved views
- [ ] Agent-only scoping enforced in UI and API tests
- [ ] Disposition from this page (QA correction) with audit
- [ ] Never show full numbers in logs (spec §67)

**Your notes:** ________________________________

---

### 8.6 Callbacks — `/app/callbacks`

**Purpose:** Do not miss follow-ups.

**Functions (spec §25)**

- Fields: lead, date, time, timezone, agent, campaign, reason, notes, status
- Statuses: Scheduled, Due, In progress, Completed, Missed, Cancelled
- Views: Today, Overdue, Tomorrow, Upcoming
- Call Now → agent desktop with that lead
- Reschedule (datetime + timezone); complete; cancel
- Reminder in notification center
- Created automatically from disposition “callback”
- Supervisor sees team; agent sees own

**Who:** Agent, Supervisor, Admin.

**Built:** List/tabs UI; Prisma model; Call Now link; live reports include callbacks. Lifecycle buttons and reminders historically incomplete.

**Gaps / improve**

- [ ] Full CRUD + status buttons in live mode
- [ ] Timezone correctness + DST tests (spec §129)
- [ ] Due reminders (in-app + optional email)
- [ ] Link callback ↔ call/disposition id

**Your notes:** ________________________________

---

### 8.7 Leads — `/app/leads`

**Purpose:** Source of truth for who we may call.

**Functions (spec §15–18)**

- Core fields: identity, phones, email, address, source, campaign, team, agent, status, priority, tags, notes, consent (status/source/date/proof), opt-out, last contact, next callback, attempts, timestamps
- Custom fields (VAT, industry, size, website, product interest, …)
- Duplicate detection: normalized phone, email, company+name → exact / possible; **merge** with field picker + audit — never auto-destroy
- Import CSV: Upload → Analyze → Map → Validate → Duplicates → Suppression → Consent → Preview → Import (background job). Error CSV download. Never freeze the browser on thousands of rows
- Export: permission, confirm “X leads with personal data”, **require reason**, log user/time/count/filters/reason
- Bulk: assign, tag, move campaign, suppress, export, delete (confirm counts)
- Detail drawer: timeline (calls, notes, callbacks, dispositions)
- Search + saved filters (spec §69–70)
- Optional quality score (transparent factors; no sensitive inferences) (spec §78)
- CSV safety: formula injection, encoding, size, MIME (spec §132–133)

**Who:** Admin/Supervisor manage; Agent working set.

**Built:** CRUD API, CSV import job, export CSV, duplicate detection on API, consent fields on schema, live UI for list/import. Merge, custom-field admin UI, saved views, bulk actions still weak.

**Gaps / improve**

- [ ] Import wizard honesty (invalid rows **before** commit; skip vs overwrite)
- [ ] Import history (who/when/counts) persisted
- [ ] Merge UI
- [ ] Consent fields mandatory in UI when FR profile requires them
- [ ] Lead detail timeline as default agent context
- [ ] XLSX import (nice-to-have)

**Your notes:** ________________________________

---

### 8.8 Campaigns — `/app/campaigns`

**Purpose:** A campaign is a **safe package**: who calls, whom, when, from which number, with which script, under which compliance profile.

**Functions (spec §19–21)**

- Wizard (non-technical): Name → Goal → Lead list → Team → Agents → Phone number → Dial mode → Schedule → Max attempts → Retry delay → Compliance profile → Script → Review → Test → Activate
- States: Draft, Testing, Ready, Running, Paused, Stopped, Completed, Archived
- Before Running, validate: telephony healthy, number valid, ≥1 agent, permissions, lead count, schedule, suppression, consent, attempt limits. **If any fail: DO NOT START**, show exact reason
- **STOP ALL CAMPAIGNS** (emergency): confirm; stop new dialing and queued outbound; **preserve active calls**; banner; audit; notify admins; Resume All only after authorization
- Bind: script, caller ID / DID pool, provider integration, agents/supervisors, calling hours, retry rules
- Clone / archive
- Comparison A vs B (spec §136)

**Who:** Tenant admin (manage). Supervisor view. Agent does not admin campaigns.

**Built:** CRUD API + UI; agent/supervisor assignment; calling hours; integrationId + callerIdId; no fake predictive. Emergency stop historically a demo modal.

**Gaps / improve**

- [ ] Pre-flight checklist that actually blocks Start
- [ ] Real emergency stop across all running campaigns
- [ ] Retry rules UI
- [ ] Holiday calendar + timezone
- [ ] Full i18n of wizard/states
- [ ] Test campaign vs production (sandbox numbers only)

**Your notes:** ________________________________

---

### 8.9 Scripts — `/app/scripts`

**Purpose:** What the agent says. Versioned. Bound to campaign. Personal copy (Option D).

**Functions (spec §74–75, §139–140)**

- Sections: Opening, Questions, Presentation, Objections, Closing, Compliance statement
- Variables: `{{first_name}}`, `{{company}}`, `{{agent_name}}`, `{{product_name}}`
- Preview with a real lead
- Versions: created, author, published, archived; **call stores which version was used**
- Option D: agent personal copy; supervisor reset to master
- Do not force a rigid script unless campaign requires it
- Email/SMS templates later (SMS only if legal)

**Who:** Admin/Supervisor edit. Agent uses during call (and edits personal copy).

**Built:** Script CRUD/publish API; editor + preview; variable hints; agent panel. Campaign binding and Option D incomplete. Agent desktop historically used separate demo script data.

**Gaps / improve**

- [ ] Campaign ↔ script binding required before Running
- [ ] Option D schema + UI + reset
- [ ] Version on CDR
- [ ] One script source (stop dual demo/live datasets)

**Your notes:** ________________________________

---

### 8.10 Teams — `/app/teams`

**Purpose:** Supervisor → agents. Quotas and live/reporting scope.

**Functions**

- Create/edit/delete team
- Members: agent or supervisor
- `maxAgents` per team; **sum cannot exceed org agent quota**
- Member picker (not raw user IDs)
- Team-scoped live wall and reports later

**Who:** Tenant admin. Supervisor may list users for picker / see own teams.

**Built:** Team + TeamMember API + `/app/teams` UI; member picker; edit/delete; quota cap; users page links here.

**Gaps / improve**

- [ ] Supervisor sees only their teams on live/reports
- [ ] Assign team on user invite in one flow
- [ ] Campaign assignment by team (not only individual agents)

**Your notes:** ________________________________

---

### 8.11 Users — `/app/users`

**Purpose:** Tenant identity. Create admins/agents/supervisors/viewers within quotas.

**Functions (spec §7, §36–37)**

- List, filter by role, search
- Create / invite by **email set-password link** (72h) — **never email plaintext passwords**
- Edit: name, email, role, active, team, **SIP trunk + Caller ID**
- Deactivate; ownership transfer
- Reset password (tenant admin for their users; platform for anyone)
- Force logout
- Sessions list; revoke session
- 2FA TOTP (spec): require for Super Admin / Admin / Manager; optional for agents; backup codes
- Seats quota enforced **on the server**

**Who:** Tenant admin (org). Platform console for global users.

**Built:** Create/list/update; email invite + resend; per-user telephony assignment; VIEWER; quotas; platform force-logout. 2FA not complete. Some edit/deactivate UX still uneven.

**Gaps / improve**

- [ ] TOTP 2FA + backup codes
- [ ] Session list + logout-all
- [ ] Show assigned campaigns + team on the row
- [ ] Clear “Create Agent / Supervisor / Viewer” primary actions (you complained these were missing)

**Your notes:** ________________________________

---

### 8.12 Sales — `/app/sales`

**Purpose:** Connect calls to money. Not an ERP.

**Functions (spec §26–28)**

- Pipeline stages: New → Contacted → Qualified → Interested → Appointment → Proposal → Won → Lost (custom stages allowed)
- Sale: customer, agent, product, amount, currency, commission, campaign, date, probability, notes
- Products: SKU, description, price, currency, active, commission %
- Commission: flat / % / campaign / product; show potential vs approved vs paid — **not accounting**
- Create sale from disposition
- Feature flag `sales_crm`

**Who:** Tenant admin (agents may create from desktop later).

**Built:** Products + deals CRUD, stage move, flag-gated UI. **Live mode must stay empty until real data** (no fake deals).

**Gaps / improve**

- [ ] Disposition → new sale
- [ ] Custom stages
- [ ] Commission dashboard (display only)
- [ ] Decide with you: keep native kanban vs HubSpot later (open decision)

**Your notes:** ________________________________

---

### 8.13 Reports — `/app/reports`

**Purpose:** Performance truth. Empty range stays empty.

**Functions (spec §31–32, §135–136)**

- Agent performance, campaign performance, lead funnel, call outcomes, conversion, sales/revenue, commission, callbacks, talk-time, attempts, contact rate
- Filters: date range, agent, campaign, team
- Export CSV / XLSX / PDF (large = async)
- Scheduler: e.g. Monday 08:00 weekly sales to manager email (queue)
- Cost analytics: cost per lead/connection/appointment/sale; margin from CDR sell vs buy
- **Never invent** scheduled digests or charts in live mode

**Who:** Supervisor, Admin, Viewer. Platform: cross-tenant later.

**Built:** Live dispositions/funnel/callbacks/compliance/talk-time; agent CSV; CDR CSV; margin & usage charges. Scheduled email digests **not** faked.

**Gaps / improve**

- [ ] Working date filters that re-query API
- [ ] Async export for large sets
- [ ] Real scheduled reports when SMTP is on
- [ ] Campaign comparison view
- [ ] i18n of leftover English labels

**Your notes:** ________________________________

---

### 8.14 Recordings — `/app/recordings`

**Purpose:** QA + legal archive. Not a public MP3 dump.

**Functions (spec §30, §66, §73, §137)**

- Play, pause, seek; download if authorized; delete if authorized
- Metadata: call, agent, lead, campaign, start, duration, storage
- Retention: 7/30/60/90/custom days; **automatic purge**; per-tenant `recordingRetentionDays` (default 90)
- Authz + short-lived URLs; **log access**; never public URLs
- QA: Reviewed / Needs coaching / Excellent / Issue; score 0–100 (Greeting, Discovery, Presentation, Objections, Closing, Compliance)
- QA queue: sample of calls; agent sees permitted feedback
- Disk policy: warn 70/80/90%; never fill disk to 100% (spec §128)

**Who:** Supervisor, Admin, Viewer. Agent typically no.

**Built:** Archive UI + player; Prisma recordings; worker purge; stream rejects expired; per-org retention in Settings. Real MixMonitor/carrier ingest still incomplete. QA scoring UI thin.

**Gaps / improve**

- [ ] Ingest from real provider recordings
- [ ] QA scorecard (or keep in Do-not-build until recordings are real — your call)
- [ ] Download/delete permission tests
- [ ] Storage encryption + integrity (P1 in decisions)

**Your notes:** ________________________________

---

### 8.15 Numbers & Caller IDs — `/app/numbers`

**Purpose:** Inventory and legal presentation.

**Three concepts (must stay separate)**

1. **Destination** — the person we call  
2. **Caller ID** — authorized presentation number  
3. **DID** — purchased/owned number (inbound/outbound inventory)

**Functions (spec §43–44)**

- Columns: number, country, provider, campaign, agent/team, status, CLI verification, capacity, active
- Actions: add, edit, assign, disable, test
- Catalog + purchase (Telnyx/Twilio/OVH when keys enabled)
- Wholesale **attach** E.164 (manual DID)
- Release / assign to campaign or agent
- **Never allow unauthorized caller IDs**
- FR mobile (06/07) CLI restricted unless a compliant path exists
- Porting workflow (ops, P1)

**Who:** Tenant admin, Platform.

**Built:** Catalog, assigned list, purchase adapters, OVH honesty (`OVH_ORDER_PAYMENT_REQUIRED` + payment URL, no fake assign), wholesale attach, Caller ID panel, campaign passes CLI, user telephony assignment. Porting is still a stub.

**Gaps / improve**

- [ ] Campaign number pool (rotation only if you approve + legal)
- [ ] KYC / allocation evidence storage for FR geographic numbers
- [ ] Clear UX: “this is CLI” vs “this is a DID we rent”
- [ ] Test number without placing a billable call vs “Test Outbound Call” that **does** call

**Your notes:** ________________________________

---

### 8.16 Integrations & Telephony — `/app/integrations`, `/app/integrations/telephony`, `/app/admin/integrations`

**Purpose:** Paste keys. Enable. Test. Select which integration a campaign/call uses. Multiple can be enabled.

**Functions (spec §33–35, §44–48)**

- Catalog: SIP trunks, number providers, Stripe, CRM, SMTP, …
- Per integration: name, type, enabled, encrypted credentials, domain/port/transport, ACL, channel limit, caller IDs, health, audit
- Test connection = **non-billable**, does not place a call
- Test outbound call = **real, possibly billable** — labeled honestly; diagnostics: provider, integrationId, destination, callerId, callId, requestId, SIP code/reason, timestamps
- Error classes: auth, ACL, balance, channel, register, CID reject, network, timeout, app
- CRM adapters: EspoCRM, generic REST, webhook (create/update lead, contact, opportunity, notes, calls, tasks, sales); last sync / errors / retry
- Webhooks: events (lead/call/callback/sale/campaign/agent login); URL, secret, retry, timeout; delivery log
- API keys: name, permissions, expiry, last used, revoke; secret shown **once**; Bearer `ak_live_*`
- MockTelephonyProvider mandatory for tests (ring, answer, busy, no-answer, fail, hangup, recording, transfer)
- TEST MODE: production campaigns off; only designated test numbers; big visual warning

**Who:** Tenant admin for tenant trunks; Platform for global providers.

**Built:** Catalog + upsert + test; org-scoped keys `${organizationId}__${definitionId}`; CommPeak adapter; Twilio/Telnyx/OVH number adapters; webhooks + delivery log + worker retry; API keys + request auth; generic test-call UI; SIP password not returned to browser. Some catalog adapters still `adapterImplemented: false`. Scheduled health jobs not built.

**Gaps / improve**

- [ ] Tenant vs platform integration IA (stop burying tenant SIP under “admin only”)
- [ ] CRM sync UI (last sync / retry) when you pick a CRM
- [ ] Render UDP/5060 unreliability — document TCP; surface **exact** SIP cause, never empty error
- [ ] Do not re-enable browser SIP.js with passwords

**Your notes:** ________________________________

---

### 8.17 Billing — `/app/billing` (+ Platform billing)

**Purpose:** How ChezRelais AK gets paid. Wallet + plans + packages + usage. Not a full accounting suite.

**Functions (SaaS + spec §134)**

- Plans: Starter / Growth / Scale / Enterprise (editable): seats, FR DIDs, minutes, features
- Wallet: cents ledger; top-up; debit; **never mutate balance without a ledger row**
- Pay-per-use: rate cards (prefix), markup, charge on hangup; package minutes first then wallet
- Call **pre-authorization** (reserve) + settle on end + release on fail
- Daily/monthly spend limits
- Entitlements: seats, DIDs, campaigns, concurrency, dialing enabled
- Stripe Checkout for wallet top-up (€25–€500); credit **only** after verified webhook; **platform Billing queue must Approve** Stripe/bank before credit/plan activate
- Vouchers: platform issue/disable; tenant redeem (BONUS ledger)
- Invoices: **statements** from wallet + plan fee; mark paid/void (wallet remains money SoT)
- Tenant page: wallet, quotas, transactions CSV, redeem, invoices
- Kill switch: unpaid / abuse / suspend → no dial
- Reseller: parent org, no nested resellers

**Who:** Tenant admin view/pay. Platform manages rates, top-up, approve, suspend.

**Built:** Largely P0–P2 in `CALL_CENTER_PLATFORM_IMPLEMENTATION_PROGRESS.md` (wallet, rates, packages, Stripe, vouchers, invoices, spend limits, margin report). Self-serve Customer Portal / plan upgrade UX still thin.

**Gaps / improve**

- [ ] Tenant plan upgrade UX (or keep platform-only — your choice)
- [ ] Honest `STRIPE_NOT_CONFIGURED`
- [ ] Cost-per-campaign on campaign page
- [ ] EU VAT on Stripe when you go live

**Your notes:** ________________________________

---

### 8.18 Compliance — `/app/compliance`

**Purpose:** Lawful outbound. Fail closed.

**Functions (spec §39–42, France doc)**

- EligibilityCheck before every outbound: ALLOWED or BLOCKED + reason  
  Reasons include: SUPPRESSION_LIST, OUTSIDE_CALLING_HOURS, MISSING_REQUIRED_CONSENT, CAMPAIGN_DISABLED, ATTEMPT_LIMIT_REACHED, INVALID_NUMBER, AGENT_NOT_AUTHORIZED, NO_TELEPHONY, COUNTRY_NOT_ALLOWED
- **No override for normal agents.** Admin exception workflow only if legally appropriate, audited
- France profile: consent-first (post 11 Aug 2026); calling hours; country allowlist; sources in `docs/COMPLIANCE_FRANCE.md` (not blogs)
- Consent evidence: status, timestamp, source, wording version, reference, withdrawal
- DNC / suppression: single, bulk CSV, API; reasons (user request, legal, wrong number, internal, other); temporary vs permanent; **never auto-remove**
- Audit of blocks (`CALL_BLOCKED_DNC` etc.)

**Who:** Tenant admin, Compliance-minded admin, Platform. Agents never configure this to bypass.

**Built:** `@atlascall/compliance` fail-closed; DNC on outbound; suppression UI (partially demo); consent schema; reports compliance slice. UI not fully the source of truth for rules yet.

**Gaps / improve**

- [ ] UI changes must persist and actually drive the engine
- [ ] Consent required in lead import + lead form
- [ ] Block log viewer (why this number was refused)
- [ ] Counsel review before production FR dialing (engine ≠ legal advice)

**Your notes:** ________________________________

---

### 8.19 Settings — `/app/settings` and children

**Purpose:** Org and user configuration without editing source code (spec §58).

| Path | Functions |
|------|-----------|
| `/app/settings` | Hub cards |
| `/app/settings/profile` | Name, email, phone, avatar, timezone, language |
| `/app/settings/security` | Password, sessions, 2FA later |
| `/app/settings/notifications` | Email/browser prefs (server-enforced) |
| `/app/settings/company` | Org profile, timezone, hours, **recording retention days** |
| `/app/settings/telephony` | Defaults, recording, dialing |
| `/app/settings/developer` | API keys + webhooks |

**Also spec:** branding (logo, title, favicon), change preview (current vs new) for SIP/rules/permissions/schedules/retention, help text next to hard settings, validation on every field.

**Who:** Everyone for profile/security; admin for company/telephony/developer.

**Built:** Split routes exist; notification prefs; company retention; developer keys/webhooks; user menu Profile / Settings / Security / Logout.

**Gaps / improve**

- [ ] Org name/timezone/hours actually used by campaigns + callbacks
- [ ] Session revoke UI
- [ ] Change-preview for dangerous settings
- [ ] Help copy in EN/FR/SQ (spec §104)

**Your notes:** ________________________________

---

### 8.20 Support — `/app/support`

**Purpose:** Tenant asks ChezRelais AK for help. Lightweight inbox, not Zendesk.

**Functions**

- Landing `#support` + in-app messages
- Conversation list, unread, open/answered/closed
- Platform inbox of all tenant tickets
- Email on reply **only if SMTP configured** (never fake)

**Who:** All tenant roles create. Platform answers.

**Built:** In-app support API/UI. Persistence historically in-memory — **must be Postgres** for production. No SLA/macros/KB (and should not grow into ITSM — see §10).

**Gaps / improve**

- [ ] Persist tickets in PostgreSQL
- [ ] Platform inbox as first-class `/platform` tab
- [ ] SMTP notify on reply

**Your notes:** ________________________________

---

### 8.21 Authentication — `/login` `/signup` `/forgot-password` `/reset-password`

**Functions (spec §36–37, §9 wizard)**

- Email/password; Argon2; rate limit; lockout; failed-login tracking
- Signup → **pending until platform approval**
- Forgot/reset via SMTP (`EMAIL_NOT_CONFIGURED` if off — never fake)
- Invite set-password
- Sessions: expiry, list, logout all, device
- Maintenance mode: tenants locked out
- Suspended org: login/refresh/API keys/wallet/dial blocked; refresh hashes cleared
- Demo enter: `/demo` only
- Optional later: SSO Google/Microsoft; TOTP

**Who:** Public, then role from JWT.

**Built:** Real JWT cookies; demo isolated; approval queue; forgot/reset; maintenance; org suspend; impersonation banner. SSO/MFA incomplete. First-run 18-step **install wizard** (spec §9) not a productized flow yet.

**Gaps / improve**

- [ ] 2FA
- [ ] Signup wizard tied to plan (SaaS C7)
- [ ] “SYSTEM READY” install wizard for self-host
- [ ] Show last login IP/browser (spec)

**Your notes:** ________________________________

---

### 8.22 Platform console — `/platform`

**Purpose:** Your company operating system.

**Functions (master SaaS spec)**

- Overview KPIs
- Approvals (registrations)
- Clients: create tenant + wallet + plan + admin account; legal fields; status; suspend/archive; quota overrides; spend limits; reseller parent
- Users: all users, edit, reset password, force logout, support login
- Rates
- Flags (api_keys, webhooks, bulk_lead_import, sales_crm, …)
- Vouchers
- Billing approval queue (Stripe/bank)
- Providers / trunks assign to tenants
- Audit + CSV export (cap e.g. 5000 rows)
- Settings: maintenance mode
- Health / doctor
- Profile + password for you

**Who:** `PLATFORM_SUPER_ADMIN` only.

**Built:** Most of the P0–P2 table in implementation progress. Integration health **jobs** still missing. Cross-tenant usage overview still thin.

**Gaps / improve**

- [ ] Customer profile completeness (legal name, currency, notes, suspend reason)
- [ ] Email on approve/reject
- [ ] GDPR export/purge per tenant (defer until EU customers — but track it)
- [ ] Command Center one-pager (spec §151) when something is on fire

**Your notes:** ________________________________

---

### 8.23 Status / Health / Doctor — `/health`, diagnostics

**Functions (spec §45–47, §101–102, §148)**

- Checks: DB, Redis, API, frontend, SIP, Asterisk/VICIdial if used, WebRTC, storage, recordings, queue workers, webhooks, email, CRM, compliance, backups, SSL
- Each: PASS / WARN / FAIL + what failed + possible cause + suggested action
- Run All Tests; export report
- CLI `pnpm run doctor` + browser Doctor
- Daily Health: backup, SIP, workers, disk, certs, failed jobs
- Alerts: SIP down, backup failed, disk, DB, certs, error rate, campaign stopped unexpectedly
- Diagnostic bundle **without secrets** (spec §99)

**Who:** All see coarse status; platform sees internals.

**Built:** `/health` components; platform health tab; doctor script. Empty SIP errors still happen on cold start. Backup center not a full product.

**Gaps / improve**

- [ ] Human-readable SIP/cold-start (your 6 Sep error)
- [ ] Backup/restore UI (spec §55–56)
- [ ] Alert destinations (email/webhook)

**Your notes:** ________________________________

---

### 8.24 Marketing site — `/`

**Functions**

- Positioning, features, pricing, Try demo, Signup (`?plan=`), support, legal
- Brand: ChezRelais AK, `admin@chezrelaisak.online`
- Must be mobile-first (you rejected heavy photo landing)

**Who:** Public.

**Built:** Landing + pricing + demo CTA. Iterate design whenever it looks “terrible” again — that was a standing request.

**Gaps / improve**

- [ ] Creative brand pass (you asked for more than a renamed AtlasCall)
- [ ] Pricing honesty vs real entitlements
- [ ] FR/SQ full marketing copy

**Your notes:** ________________________________

---

### 8.25 Notifications (shell)

**Functions (spec §53)**

- In-app: campaign stopped, SIP down, agent offline, callback due, import done/failed, webhook failed, storage, backup, update
- Bell, unread count, mark read / all, click-through
- Prefs server-enforced
- Low balance / quota (in-app + webhook `low_balance` + email if SMTP)

**Who:** All (scoped).

**Built:** Notification model + prefs + some events. Bell historically fake/hardcoded — treat as improvement target.

**Gaps / improve**

- [ ] Real unread counts
- [ ] Callback-due + import-done events
- [ ] WS push later

**Your notes:** ________________________________

---

## 9. Spec features that are not (yet) first-class modules

These are in `SPEC.md` and should stay on your radar while reviewing.

| Spec | Feature | Status | Notes |
|------|---------|--------|--------|
| §9 | 18-step first-run install wizard | Spec / partial | Self-host operability |
| §21 | Emergency stop all campaigns | Partial | Must be huge, confirmed, audited |
| §34–35 | Webhooks + API keys | Live | Developer settings |
| §38 | Audit log | Live writes + platform UI + CSV | Tenant-friendly viewer still a gap |
| §46–50 | Automated test suite, mock telephony, Playwright E2E, test DB reset | Partial | Never disable failing tests |
| §51–52 | Understandable errors + error dashboard | Partial | “No French number assigned” not “Internal error” |
| §54 | System update center | Spec | Never auto-update prod without backup |
| §55–56 | Backup center + DR test | Spec | Restore must be verified |
| §57 | Migrations only | Live (Prisma) | Never hand-edit prod schema |
| §60–65 | Docker, VPS install.sh, firewall, SIP hardening | Partial | Document why each port is open |
| §68 | Retention preview before delete | Partial | Recordings yes; leads/audit later |
| §69–71 | Global search, filter builder, bulk actions | Partial | |
| §76–77, §141 | Optional AI (summaries, QA, translation) | **After** stable calling | AI never decides who is legal to call; cost caps; disable switch |
| §80–82 | Observability, job admin, cron UI | Partial | Worker exists; no arbitrary code exec |
| §83 | SMTP | Live when configured | Test email button |
| §84–85, §92 | Responsive + a11y + keyboard call controls | Ongoing | You required 100% mobile |
| §87, §153 | Load test 5/20/50/100 agents | Spec | Mock telephony; never invent numbers |
| §88–89 | Security + permission matrix tests | Partial | Snyk in toolchain |
| §94 | Fail-safe: if uncertain, **do not place call** | Rule | |
| §95–97 | Idempotency, events, dedup | Partial | Prevent duplicate sales/CDRs |
| §98 | Rate limits (login vs agent vs webhooks) | Partial | Don’t throttle live calls wrongly |
| §103–107 | Friendly admin, help, validation, confirmations | Ongoing | |
| §114 | Feature flags | Live | |
| §115–116 | Demo vs Sandbox | Partial | Sandbox = real integrations, test numbers only |
| §122–125 | Business-rule tests + launch checklist | Spec | |
| §126–128 | Daily health, alerts, disk | Partial | |
| §131 | Branding | Partial | ChezRelais AK |
| §138 | Training mode | Spec | |
| §151 | Command Center | Spec | |
| §157 | Future: inbound, IVR, SMS, email campaigns, payments, customer portal, mobile app, WFM | **Do not build now** unless you ask | |

---

## 10. Do not build (unless you explicitly change this)

From `docs/ATLASCALL_DO_NOT_BUILD.md` and chats:

1. Full workforce management / shift bidding  
2. WhatsApp / SMS blast / social messaging as a dialer  
3. Zendesk-class ITSM / customer chat widget  
4. FreePBX / self-hosted PBX admin parity  
5. Autonomous AI calling agents  
6. Copying GPL VICIdial/GOautodial code into this repo  
7. ERP / payroll / VAT filing  
8. Native iOS/Android apps (responsive web first)  
9. Video conferencing  
10. Fax / voice broadcast  
11. Marketing automation (HubSpot territory)  
12. Custom ABAC policy designer  
13. Screen spy of agent desktops  
14. Predictive dialing **faked** in UI  
15. Fake money movement when Stripe is unset  

---

## 11. Open decisions (fill while you review)

From `docs/ATLASCALL_DECISIONS_REQUIRED.md`. Tick one per row.

| # | Question | Options | Your choice |
|---|----------|---------|-------------|
| 1 | Predictive dialing | Never / ratio later / full / buy engine | |
| 2 | Billing gate before dial | Paid-only / trial minutes then block / warn / platform override | Trial+block recommended |
| 3 | Spy / whisper / barge | Never / listen-only / full / defer | Legal FR review |
| 4 | Sales module depth | Hide / simple kanban / full products / HubSpot | Native deals exist behind flag |
| 5 | Inbound / blended | Outbound only / callback inbound / full IVR | |
| 6 | VoIP provider order | Twilio / Telnyx / OVH / SIP PBX | CommPeak is first **adapter**, not exclusive |
| 7 | Email | In-app only / critical mail / Novu / Resend | SMTP already for reset/invite |
| 8 | MFA / SSO timing | Defer / TOTP / Google-Microsoft / both | |
| 9 | Impersonation | Never / read-only / full audited | Full 20m **already built** — confirm you want it |
| 10 | CLI rotation / local presence | One CLI / pool / geo-match | FR rules |
| 11 | AMD (answering machine) | No / carrier AMD / custom | |
| 12 | Script branching | Linear / if-else / visual builder | Option D + linear recommended |
| 13 | Custom roles | Keep 5 enums / toggles / full CRUD | VIEWER already added |
| 14 | Supervisor campaign edit | View-only / limited edit / full | |

---

## 12. Commercial packaging (what you sell)

| SKU | Meaning |
|-----|---------|
| Seat | Per agent / month |
| Number rental | FR geographic DIDs first; mobile only if ARCEP path allows |
| Usage | Outbound minutes, recording overage |
| Add-ons | Extra campaigns, CRM sync, extra softphone seats |

Plans (editable): Starter 3 seats / 1 DID / 500 min → Growth 10 / 5 / 5 000 → Scale 50 / 20 / 25 000 → Enterprise custom.

Hosted vs self-host: same app; billing/numbers optional via flags for self-host.

---

## 13. Honest gap vs the original PDF

The PDF has **162 sections**. We did **not** implement all of them. Intentionally:

1. Foundation + multi-tenant SaaS (your Kavkom ask) shipped in parallel with outbound core.  
2. Many screens started as **demo** so you could tour the product; live wiring followed module by module.  
3. Some module markdown in `docs/MODULES/` is **stale** (still says “UI not wired”). Trust **this file + live `/app` + API** when they disagree.  
4. Real carrier calling depends on **your** SIP/DID credentials, IP ACL, and host UDP/TCP. Empty telephony errors are often cold start or blocked UDP — not a fake “success”.  
5. France production dialing needs **counsel**, consent evidence, and a real number — the engine is necessary but not sufficient.

Implementation progress checklist: `docs/CALL_CENTER_PLATFORM_IMPLEMENTATION_PROGRESS.md` (P0–P2 largely `[x]` as of early Sep 2026).

---

## 14. Suggested improvement order (when you finish reading)

Not auto-starting — this is for **your** review pass:

1. **Trust & honesty:** live vs demo labels, no fake KPIs/sales/SIP success.  
2. **Agent loop:** desktop + autodialer + disposition + callback + hopper + campaign RUNNING gate.  
3. **Supervisor loop:** live WS wall + recordings playback + reports from real CDRs.  
4. **Admin loop:** campaign pre-flight, emergency stop, DNC UI = engine, lead import honesty.  
5. **Your loop:** platform approvals, billing queue, health that explains SIP/cold start.  
6. **Hardening:** 2FA, backup/restore, Playwright happy path, load test, counsel on FR.  
7. **Only then:** AI summaries, inbound, whisper/barge, predictive.

---

## 15. Pointers (do not duplicate entire files here)

| File | What it is |
|------|------------|
| `SPEC.md` | Original 162-section PDF, full text |
| `docs/SAAS_PRODUCT.md` | Subscriptions + DIDs |
| `docs/CALL_CENTER_PLATFORM_MASTER_PROMPT.md` | Multi-tenant SaaS build prompt |
| `docs/CALL_CENTER_PLATFORM_IMPLEMENTATION_PROGRESS.md` | What is already ticked done |
| `docs/PLATFORM_REBUILD_MASTER.md` | Sep 2026 telephony/teams rebuild |
| `docs/DECISIONS.md` | Architecture decisions |
| `docs/COMPLIANCE_FRANCE.md` | FR law sources |
| `docs/ATLASCALL_MISSING_FEATURES.md` | Deep missing-feature research |
| `docs/ATLASCALL_DO_NOT_BUILD.md` | Scope fence |
| `docs/ROLE_ACCESS_MATRIX.md` | Role × action |
| `docs/COMMPEAK_SIP.md` | First SIP adapter ops |
| `docs/AI_HANDOFF.md` | Short handoff for other AIs |
| `docs/MODULES/*.md` | Older per-route notes |

---

*End of review workbook. Update the checkboxes as you decide. When you want a module rebuilt, point at its section number in this file.*
