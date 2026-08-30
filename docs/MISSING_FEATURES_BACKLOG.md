# AtlasCall — Missing Features Backlog

**Created:** 2026-08-31  
**Source:** Repo audit + 30+ GitHub reference projects  
**Status:** Backlog for phased implementation — **not started** unless user approves each phase  
**Live app:** https://web-five-rho-47.vercel.app/

Legend: 🔴 Critical · 🟠 Important · 🟡 Nice-to-have · ⬜ Defer

---

## Cross-cutting (all modules)

| # | Feature | Priority | References | AtlasCall today |
|---|---------|----------|------------|-----------------|
| X1 | Honest **Demo vs Live** banners on every simulated module | 🔴 | Command §23 | Partial |
| X2 | **PermissionsGuard** on all API controllers | 🔴 | ForgeStack, saas-root | JWT only on some routes |
| X3 | **Tenant isolation** tests (API penetration) | 🔴 | saas-root RLS patterns | Partial org scoping |
| X4 | **Audit log** UI for admin actions | 🟠 | ForgeStack | DB audit log exists, no UI |
| X5 | **Notification center** (bell, unread, mark read, mark all) | 🔴 | Chatwoot, Novu, shadcn | Toast only |
| X6 | **WebSocket/SSE** for live call + notification events | 🟠 | OpDesk, DialerJazz | None |
| X7 | Complete **en/fr/sq** (campaigns, reports, sales, wizard) | 🔴 | Twenty, EspoCRM | Partial |
| X8 | **ModuleInfo** on every major route | 🟠 | Command §18 | 10 modules done |
| X9 | Settings: **profile + change password** for tenant users | 🔴 | saas-root | Platform only |
| X10 | **Saved filters / views** on list pages | 🟡 | Twenty, EspoCRM | None |

---

## Platform Super Admin (`/platform`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| P1 | Registration approval queue | 🔴 | ForgeStack | ✅ Built (needs migration deploy) |
| P2 | List/suspend/create tenants | 🔴 | ForgeStack | ✅ API + UI |
| P3 | All users: edit email, role, reset password | 🔴 | ForgeStack | ✅ API + UI |
| P4 | Own profile + change password | 🔴 | — | ✅ Built |
| P5 | **Impersonate tenant admin** (audit logged) | 🟡 | ForgeStack | ❌ Missing |
| P6 | **Audit log viewer** (registrations, password resets) | 🟠 | ForgeStack | ❌ Missing |
| P7 | **Usage / billing overview** per tenant | 🟡 | ForgeStack | ❌ Missing |
| P8 | **Platform support inbox** (all tenant tickets) | 🔴 | Chatwoot | Partial (support API exists) |

---

## Agent Desktop (`/app/agent`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| A1 | Single-screen: lead + phone + script + disposition | 🔴 | OMniLeads, Open Cold Dialer | ⚠️ Partial |
| A2 | **WebRTC / SIP softphone** (browser dial) | 🔴 | Open Cold Dialer, OpDesk | ❌ Simulated |
| A3 | Call states: ringing / connected / hold / wrap-up | 🔴 | VICIdial, OpDesk | ❌ Simulated |
| A4 | Mute, hold, transfer, DTMF keypad | 🟠 | OpDesk | Toast only |
| A5 | **Script Option D**: personal copy beside call | 🔴 | User decision | ❌ Need schema + UI |
| A6 | Call timer + talk time | 🟠 | All dialers | ❌ Missing |
| A7 | Disposition → save to API + lead status update | 🔴 | VICIdial | Demo local only |
| A8 | Schedule callback from disposition | 🔴 | VICIdial | Partial |
| A9 | **Call notes** persisted per call (not just lead) | 🔴 | Atomic CRM | Partial |
| A10 | Next lead preview | 🟠 | GOautodial preview mode | ❌ Missing |
| A11 | Agent Ready / Not-Ready + pause reason | 🟠 | OpDesk, Capellia | ❌ Missing |
| A12 | Phone connection status + reconnect | 🟠 | Open Cold Dialer | ❌ Missing |
| A13 | Agent personal stats (calls today, talk time) | 🟡 | OpDesk KPIs | Demo metrics |
| A14 | Training / sandbox mode | 🟡 | SPEC | ❌ Missing |

---

## Autodialer (`/app/autodialer`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| D1 | Real dialer engine (not setTimeout) | 🔴 | Capellia, ICTDialer | ❌ Simulated |
| D2 | Campaign-bound lead hopper (FIFO/priority) | 🔴 | Capellia Redis hopper | ❌ Missing |
| D3 | Dial modes: manual / preview / progressive | 🔴 | VICIdial, GOautodial | UI labels only |
| D4 | States: ready→dialing→ringing→connected→wrap-up | 🔴 | All dialers | Partial demo |
| D5 | No-answer / busy / voicemail / failed handling | 🔴 | VICIdial retry rules | ❌ Missing |
| D6 | Duplicate call prevention (same lead) | 🔴 | VICIdial | ❌ Missing |
| D7 | Compliance pre-dial check (DNC, consent, hours) | 🔴 | SPEC, Capellia DNC | Package exists, not wired |
| D8 | Pause / resume queue | 🔴 | All dialers | Partial UI |
| D9 | Campaign must be **running** to dial | 🔴 | GOautodial | ❌ Not enforced |
| D10 | Agent permission + campaign assignment check | 🔴 | RBAC | Partial |

---

## Callbacks (`/app/callbacks`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| C1 | **Callbacks API** (CRUD + lifecycle) | 🔴 | VICIdial, OpenTeleCRM | ❌ No controller |
| C2 | Statuses: due / upcoming / missed / completed / cancelled | 🔴 | VICIdial | Demo state only |
| C3 | Call Now → agent desktop with lead context | 🔴 | — | ✅ Partial |
| C4 | Reschedule with datetime picker + timezone | 🔴 | OpenTeleCRM | Partial (demo +1 day) |
| C5 | Mark complete / cancel | 🔴 | — | ❌ Missing buttons |
| C6 | View lead / edit note | 🟠 | Atomic CRM | ❌ Missing |
| C7 | Callback reminders → notification center | 🔴 | Chatwoot | ❌ Missing |
| C8 | Ownership (agent vs team visibility) | 🔴 | RBAC | ❌ Not enforced |
| C9 | Link callback to call disposition record | 🟠 | VICIdial | ❌ Missing |

---

## Leads (`/app/leads`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| L1 | CSV import wizard (upload→map→validate→result) | 🔴 | GOautodial, shadcn-import | ⚠️ Partial (live API) |
| L2 | **XLSX import** | 🟡 | EspoCRM | ❌ Missing |
| L3 | Duplicate detection (phone normalized) | 🔴 | VICIdial | API yes; UI preview weak |
| L4 | Invalid row preview before import | 🔴 | react-admin-import-csv | Simulated counts |
| L5 | Skip vs overwrite duplicate policy | 🟠 | shadcn-import-csv | ❌ Missing |
| L6 | Import history (who, when, counts) | 🟠 | GOautodial | ❌ Missing |
| L7 | Lead detail drawer (timeline, calls, notes) | 🔴 | Twenty, EspoCRM | ❌ Missing |
| L8 | Bulk actions (assign, tag, export, delete) | 🟠 | EspoCRM | Export only |
| L9 | Custom fields (admin-defined) | 🟡 | EspoCRM | Schema supports JSON |
| L10 | Consent fields on lead (status, source, date) | 🔴 | SPEC FR | Schema yes, UI weak |
| L11 | Tags + priority filters | 🟠 | Twenty | Partial |
| L12 | Lead search (full-text) | 🔴 | Twenty | Basic filter |
| L13 | Merge duplicate leads | 🟡 | EspoCRM | ❌ Missing |
| L14 | Large file: server-side chunk import | 🔴 | Parmar queue | Job exists, needs hardening |

---

## Campaigns (`/app/campaigns`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| M1 | **Campaigns API** + Prisma persistence | 🔴 | GOautodial, VICIdial | ❌ Demo only |
| M2 | States: draft→testing→ready→running→paused→stopped | 🔴 | VICIdial | UI only |
| M3 | Pre-activation validation checklist | 🔴 | SPEC | UI hint only |
| M4 | Assign agents to campaign | 🔴 | VICIdial | ❌ Missing |
| M5 | Attach script + caller ID number | 🔴 | GOautodial | ❌ Missing |
| M6 | Calling schedule (hours, timezone) | 🔴 | VICIdial | ❌ Missing |
| M7 | Retry rules per disposition | 🔴 | VICIdial | ❌ Missing |
| M8 | Max attempts per lead | 🔴 | VICIdial | ❌ Missing |
| M9 | Emergency stop all campaigns | 🟠 | SPEC | Demo modal |
| M10 | Campaign clone | 🟡 | GOautodial | ❌ Missing |
| M11 | Full i18n for wizard + states | 🔴 | — | ❌ Much EN hardcoded |
| M12 | Link leads to campaign (import or select) | 🔴 | GOautodial | ❌ Missing |

---

## Scripts / Scripta (`/app/scripts`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| S1 | Master script CRUD + publish | 🔴 | Open Cold Dialer | ✅ Real API |
| S2 | **Agent personal copy (Option D)** schema | 🔴 | User decision | ❌ Missing |
| S3 | Script visible on agent desktop during call | 🔴 | Open Cold Dialer | ⚠️ Panel exists |
| S4 | Script sections (opening, objection, close) | 🟠 | VICIdial | Partial |
| S5 | Variable substitution ({leadName}, etc.) | 🟠 | VICIdial | Partial in lib |
| S6 | Attachments on script | 🟡 | — | ✅ Demo |
| S7 | Campaign→script binding | 🔴 | GOautodial | ❌ Missing |
| S8 | Version history / publish workflow | 🟡 | — | Partial version num |
| S9 | Supervisor reset agent copy to master | 🟠 | Option D design | ❌ Missing |

---

## Support (`/app/support`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| U1 | Tenant → platform admin messaging | 🔴 | Chatwoot | In-memory API |
| U2 | Landing page `#support` entry | 🔴 | — | ✅ Added |
| U3 | Conversation list + unread count | 🔴 | Chatwoot | Partial |
| U4 | Platform admin inbox (all tenants) | 🔴 | Chatwoot | Partial API |
| U5 | Assign ticket to support agent | 🟡 | Chatwoot | ❌ Missing |
| U6 | Status: open / answered / closed | 🟠 | Zammad | Partial |
| U7 | Email notification on reply | 🟡 | SMTP integration | Scaffold only |
| U8 | Persist tickets in PostgreSQL | 🔴 | — | ❌ In-memory |

---

## Users (`/app/users`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| R1 | List + create users | 🔴 | React Admin | ✅ API |
| R2 | **Edit user** (name, role, active) | 🔴 | React Admin | ❌ Buttons not wired |
| R3 | Deactivate / reactivate | 🔴 | — | ❌ UI missing |
| R4 | Reset password (tenant admin) | 🟠 | ForgeStack | Platform only |
| R5 | Invite by email (set password link) | 🟡 | saas-root | ❌ Missing |
| R6 | Show assigned campaigns + team | 🟠 | GOautodial | ❌ Missing |
| R7 | Permission matrix in UI | 🟡 | — | ❌ Missing |

---

## Live / Supervisor (`/app/live`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| V1 | Real-time active calls wallboard | 🔴 | OpDesk | ❌ Demo |
| V2 | Agent status grid (ready/on-call/paused) | 🔴 | OpDesk | ❌ Demo |
| V3 | Queue stats (waiting, longest wait) | 🟠 | OpDesk | ❌ Missing |
| V4 | Spy / whisper / barge | 🟡 | OpDesk | Category B + telephony |
| V5 | Supervisor-scoped data (team only) | 🔴 | OMniLeads | ❌ Not enforced |

---

## Reports (`/app/reports`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| E1 | Reports from real call/lead data | 🔴 | GOautodial | ❌ Demo cards |
| E2 | Agent performance report | 🔴 | VICIdial | Demo table |
| E3 | Campaign performance | 🔴 | GOautodial | ❌ Missing |
| E4 | Disposition distribution | 🟠 | VICIdial | ❌ Missing |
| E5 | Export CSV/PDF | 🟡 | SuiteCRM | ❌ Missing |
| E6 | Date range filter (working) | 🟠 | — | UI only |
| E7 | Full i18n | 🔴 | — | ❌ EN hardcoded |

---

## Recordings (`/app/recordings`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| W1 | Store recordings from real calls | 🔴 | CallCenter CRM MixMonitor | Schema yes |
| W2 | Play audio in browser | 🔴 | OpDesk | Demo placeholder |
| W3 | Download with permission check | 🟠 | — | Partial |
| W4 | Retention policy + expiry warnings | 🟠 | SPEC | UI hint |
| W5 | Filter by agent/campaign/date | 🟠 | OpDesk CDR | Partial |
| W6 | Supervisor review / QA flag | 🟡 | OMniLeads | ❌ Missing |

---

## Numbers (`/app/numbers`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| N1 | Catalog + assign numbers | 🔴 | Wazo | ✅ Real API |
| N2 | Assign number to **campaign** | 🔴 | GOautodial | ❌ Missing link |
| N3 | Provider readiness status | 🟠 | — | ✅ Partial |
| N4 | Number porting workflow | 🟡 | Wazo | UI stub |
| N5 | Per-number label / purpose | 🟡 | Open Cold Dialer | Partial |

---

## Billing (`/app/billing`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| B1 | Stripe Checkout live | 🟠 | ForgeStack | Scaffold |
| B2 | Entitlements gate calling | 🔴 | SPEC | Partial |
| B3 | Usage metering (minutes, seats) | 🟠 | Kazoo ledger | Schema partial |
| B4 | Invoice history | 🟡 | — | ❌ Missing |

---

## Compliance (`/app/compliance`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| O1 | DNC list CRUD + API persistence | 🔴 | Capellia, VICIdial | Demo + console.log |
| O2 | Bulk DNC import | 🟠 | VICIdial | Export only |
| O3 | **Block dial** when on DNC (engine hook) | 🔴 | SPEC | Package only |
| O4 | Consent tracking per lead | 🔴 | SPEC FR | Schema yes |
| O5 | Calling hours rules | 🔴 | SPEC FR | ❌ Missing UI |
| O6 | Suppression hit logging | 🟠 | — | ❌ Missing |

---

## Sales (`/app/sales`)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| Y1 | Deals / pipeline tied to leads | 🟡 | Frappe CRM, Atomic CRM | Demo only |
| Y2 | Commission tracking | ⬜ | SPEC | Defer unless requested |
| Y3 | Sale from disposition | 🟠 | OpenTeleCRM | ❌ Missing |

---

## Notifications (system)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| F1 | Notification model (DB) | 🔴 | saas-root | ❌ Missing |
| F2 | Bell icon + dropdown inbox | 🔴 | Chatwoot, shadcn | Partial link |
| F3 | Unread count (accurate) | 🔴 | Chatwoot | ❌ Fake/hardcoded |
| F4 | Mark as read / mark all read | 🔴 | Chatwoot | ❌ Missing |
| F5 | Click notification → navigate | 🔴 | Chatwoot | Partial |
| F6 | Event types: callback due, import done, etc. | 🔴 | OMniLeads | ❌ Missing |
| F7 | Realtime push (WebSocket) | 🟠 | OpDesk | ❌ Missing |
| F8 | i18n notification text | 🔴 | — | ❌ Missing |

---

## Telephony (when VoIP purchased)

| # | Feature | Priority | References | Status |
|---|---------|----------|------------|--------|
| T1 | TelephonyProvider adapter (Twilio/Telnyx/OVH) | 🔴 | Open Cold Dialer | Mock only |
| T2 | SIP.js or carrier SDK in browser | 🔴 | Open Cold Dialer | ❌ Missing |
| T3 | Outbound originate API | 🔴 | CallCenter CRM AMI | Partial scaffold |
| T4 | Call status webhooks | 🔴 | Parmar, Twilio | ❌ Missing |
| T5 | Recording storage pipeline | 🔴 | MixMonitor pattern | ❌ Missing |
| T6 | Caller ID rotation | 🟡 | Exodus | Defer |
| T7 | Environment vars documented | 🔴 | — | Partial |

---

## Recommended implementation phases

Aligns with your "all of them" rebuild order:

| Phase | Focus | Backlog IDs | Depends on |
|-------|-------|-------------|------------|
| **0** | Deploy platform migration + Category A i18n/RBAC | X1–X3, X7, R2–R3, X9 | — |
| **1** | Callbacks API + UI + notifications seed | C1–C9, F1–F6 | — |
| **2** | Campaigns API + agent assignment + script/number link | M1–M12, S7 | Phase 0 |
| **3** | Script Option D (personal copy) | S2, S3, S9, A5 | Phase 2 |
| **4** | Support Chatwoot-style (Postgres) | U1–U8, P8 | — |
| **5** | Leads hardening (import, timeline, bulk) | L1–L14 | — |
| **6** | Compliance engine wired to dialer | O1–O6, D7 | Phase 2 |
| **7** | Autodialer real engine | D1–D10, T1–T5 | VoIP + Phase 2+6 |
| **8** | Live/supervisor wallboard | V1–V5 | Phase 7 |
| **9** | Reports + recordings from real calls | E1–E7, W1–W6 | Phase 7 |
| **10** | Billing Stripe live | B1–B3 | User decision |

---

## Count summary

| Priority | Count |
|----------|-------|
| 🔴 Critical | ~85 |
| 🟠 Important | ~35 |
| 🟡 Nice-to-have | ~20 |
| ⬜ Defer | ~5 |

**Total tracked items:** ~145

---

## What to tell the user

This backlog is the **full gap** vs reference products. We will **not** implement all 145 at once. Each phase needs your **"go"** on that phase.

Next step when ready: **"Start Phase 0"** or pick a specific phase number.
