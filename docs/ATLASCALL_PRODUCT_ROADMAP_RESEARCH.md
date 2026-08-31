# AtlasCall — Product Roadmap (Research Blueprint)

**Created:** 2026-08-31  
**Phase:** Research only — no implementation until user approval  
**Companion docs:** [`ATLASCALL_MISSING_FEATURES.md`](./ATLASCALL_MISSING_FEATURES.md), [`ATLASCALL_DO_NOT_BUILD.md`](./ATLASCALL_DO_NOT_BUILD.md)

---

## Roadmap philosophy

AtlasCall moves from **honest demo** → **production outbound dialer** → **growth CRM** → **optional enterprise**. Each phase has exit criteria. Do not skip **Foundation** security/compliance work.

**Locked user decisions (from prior sessions):**
- Support: landing `#support` + in-app tenant → platform admin  
- Scripts: Option D (personal agent copy)  
- Telephony: mock until VoIP purchased  

---

## FOUNDATION (Phase 0 — prerequisite for everything)

**Goal:** Secure, honest, translatable base. No fake production claims.

| Feature | Priority | Reason | Dependencies | Who |
|---------|----------|--------|--------------|-----|
| PermissionsGuard on all API routes | P0 | Prevent privilege escalation | RBAC package | System |
| Cross-tenant isolation tests | P0 | Prevent data leaks | Test harness | System |
| Demo vs Live banners on simulated modules | P0 | User trust | UI | All |
| Fix demo-mode 401 on billing/numbers | P0 | Demo usability | authMode | All |
| Complete en/fr/sq (campaigns, reports, sales) | P0 | FR/AL markets | i18n | All |
| Persist CSV import jobs to DB | P0 | Import history truth | Worker/schema | Admin |
| Audit log read API (no UI yet ok) | P1 | Platform forensics | Prisma | Platform |
| Background worker scaffold (BullMQ) | P0 | Async imports/webhooks | Redis | System |
| OpenAPI export | P2 | Integrations | Nest | Dev |

**Exit criteria:** All P0 security items green; no module claims "live" without API; i18n tests pass.

---

## MVP (Phase 1 — first paying tenant can dial)

**Goal:** Tenant admin configures campaign → agent dials real calls → disposition saved → callback scheduled.

| Feature | Priority | Reason | Dependencies | Who |
|---------|----------|--------|--------------|-----|
| Twilio OR Telnyx adapter live | P0 | Core product | User credentials | System |
| Carrier webhooks (state sync) | P0 | Call state truth | Telephony | System |
| SIP.js softphone with env config | P0 | Browser calling | SIP_* vars | Agent |
| Unified server + softphone call state | P0 | Single truth | Architecture | System |
| Campaign: script + number + agents + hours | P0 | Runnable campaigns | Modules | Admin |
| Campaign pre-flight validation | P0 | Prevent misdials | Compliance | Admin |
| Durable dialer hopper | P0 | Queue integrity | Redis | System |
| Compliance pre-dial (DNC + consent) | P0 | Legal | packages/compliance | System |
| Wrap-up → lead status + disposition API | P0 | CRM loop | Dialer | Agent |
| Callback CRUD + quick chips (extend) | P0 | Follow-up | Callbacks | Agent |
| Lead detail drawer (basic timeline) | P0 | Agent context | Leads | Agent |
| Personal script copy (Option D) | P0 | User decision | Scripts | Agent |
| Dashboard → reports/summary | P0 | Admin home | Reports | Admin |
| Stripe webhooks + entitlements | P0 | SaaS billing | Stripe | Platform |
| Tenant profile + password settings | P0 | Self-service | Auth | All |
| Notification center (in-app) | P1 | Callback reminders | Notifications | All |

**Exit criteria:** End-to-end outbound call on staging with real carrier; disposition in DB; recording stub or carrier URL; one tenant on paid plan.

---

## PRODUCTION (Phase 2 — operational call center)

**Goal:** Supervisor can run team; admin can import leads safely; compliance enforced for France.

| Feature | Priority | Reason | Dependencies | Who |
|---------|----------|--------|--------------|-----|
| Recording capture + signed playback | P0 | QA/compliance | Storage, telephony | Supervisor |
| Live wallboard (SSE/WebSocket) | P1 | Real-time ops | Live module | Supervisor |
| Ready/Not-Ready + pause codes | P1 | Workforce visibility | Presence | Agent |
| Wrap-up timer enforcement | P1 | Pacing | Dialer | Agent |
| Import: duplicate skip/overwrite preview | P0 | Data safety | Import | Admin |
| Import: invalid row preview | P0 | Data quality | Import | Admin |
| Max attempts + retry rules | P0 | Harassment prevention | Campaigns | Admin |
| Bloctel check (France) | P0 | Market requirement | External API | System |
| Consent management UI | P0 | GDPR | Compliance | Admin |
| Custom dispositions | P1 | Vertical fit | Campaigns | Admin |
| Reports: connect/answer/talk KPIs | P1 | Operations | Call data | Admin |
| Platform support inbox | P1 | SaaS ops | Support | Platform |
| Audit log UI | P1 | Security | Audit API | Platform |
| Usage metering (minutes) | P1 | Plan limits | Billing | Platform |
| Outbound webhooks + delivery log | P1 | Integrations | Worker | Admin |
| User invite-by-email | P1 | Onboarding | SMTP | Admin |
| Forgot password | P1 | Standard auth | SMTP | All |
| Email on registration approval | P1 | Signup UX | SMTP | Platform |

**Exit criteria:** 10+ concurrent agents; supervisor wallboard; FR compliance checklist passed; import of 10k leads without data loss.

---

## GROWTH (Phase 3 — competitive SMB dialer)

**Goal:** Match Aircall/CloudTalk core for outbound sales teams.

| Feature | Priority | Reason | Dependencies | Who |
|---------|----------|--------|--------------|-----|
| Saved lead filters/views | P1 | Productivity | Leads UI | Admin |
| Bulk lead actions | P1 | Admin efficiency | Leads API | Admin |
| XLSX import | P2 | EU norm | Import | Admin |
| Merge duplicate leads | P2 | Hygiene | Dedup | Admin |
| Campaign clone/archive | P2 | Admin speed | Campaigns | Admin |
| Onboarding wizard | P1 | Time-to-value | All modules | Admin |
| Agent performance leaderboard | P1 | Coaching | Reports | Supervisor |
| Recording retention automation | P1 | GDPR cost | Worker | Admin |
| Telnyx/OVH number catalog live | P1 | Number management | Integrations | Admin |
| HubSpot OR Salesforce sync (one) | P2 | CRM bridge | OAuth | Admin |
| Public API keys per tenant | P2 | Partners | Auth | Admin |
| Local notification preferences | P2 | UX | Notifications | All |

**Exit criteria:** Sales team completes daily outbound loop faster than spreadsheet + mobile phone; NPS from pilot customers.

---

## ADVANCED (Phase 4 — optional power features)

**Goal:** High-volume outbound; supervisor coaching. **Requires explicit user approval per feature.**

| Feature | Priority | Reason | Dependencies | Who |
|---------|----------|--------|--------------|-----|
| Preview dial mode (full) | P1 | Agent control | Hopper | Agent |
| Progressive dial mode (full) | P1 | Throughput | Hopper | System |
| Predictive/ratio dialing | P2 | High volume | Telephony math | Admin |
| Spy/whisper/barge | P2 | Live coaching | Carrier feature | Supervisor |
| Warm transfer | P2 | Escalation | Telephony | Agent |
| AMD (voicemail detection) | P2 | Efficiency | Carrier | System |
| Rule-based lead scoring | P2 | Prioritization | Leads | Admin |
| Sales pipeline (simple kanban) | P2 | Revenue tracking | Sales API | Admin |
| Email notifications (callbacks) | P2 | Off-screen alerts | Novu/SMTP | Agent |
| MFA (TOTP) | P2 | Enterprise security | Auth | All |

**Exit criteria:** Each feature shipped only after human decision gate cleared.

---

## ENTERPRISE (Phase 5 — if market demands)

| Feature | Priority | Reason | Dependencies | Who |
|---------|----------|--------|--------------|-----|
| SSO (SAML/OIDC) | P2 | Enterprise IT | Auth | Platform |
| Impersonate tenant (audited) | P2 | Support | Audit | Platform |
| Custom roles (beyond 4) | P3 | Large orgs | RBAC redesign | Platform |
| Multi-team hierarchy | P3 | Enterprise structure | Schema | Admin |
| GDPR tenant purge/export | P2 | EU enterprise | Legal | Platform |
| 99.9% SLA monitoring | P2 | Enterprise sales | Infra | Platform |
| Dedicated region deployment | P3 | Data residency | Infra | Platform |

**Note:** QA scorecards, WFM, AI assist, omni-channel → see **Do Not Build** unless user overrides.

---

## Screen redesign research (UX blueprint — not implemented)

### Platform Super Admin (`/platform`)
- **Layout:** Left tabs — Approvals · Tenants · Users · Support · Audit · Health · Profile  
- **Prominent:** Pending registration count badge; suspended tenant alerts  
- **Hidden:** Raw JWT, password hashes (never)  
- **Pattern:** [Quartz admin](https://github.com/Quartz-Solutions/saas), [ForgeStack](https://github.com/juano-morello/ForgeStack)

### Client Admin Dashboard (`/app`)
- **Layout:** 4 KPI cards + quick actions row + recent activity feed  
- **Prominent:** Active campaigns, calls today, compliance blocks, billing status  
- **Hidden:** Agent-level micro stats  
- **Pattern:** [Twenty home](https://github.com/twentyhq/twenty)

### Supervisor Live (`/app/live`)
- **Layout:** Wallboard grid (agent cards) + campaign sidebar + alert strip  
- **Prominent:** Agent state color, queue depth, SLA countdown  
- **Hidden:** Campaign edit controls  
- **Pattern:** [OpDesk](https://github.com/Ibrahimgamal99/OpDesk)

### Agent Desktop (`/app/agent`)
- **Layout:** Lead header · Script (left 40%) · Softphone (right) · Disposition bar (bottom sticky)  
- **Prominent:** Phone number, script section, primary disposition buttons  
- **Hidden during call:** Navigation, settings  
- **Pattern:** [Open Cold Dialer](https://github.com/6t9xstar/Open-Cold-Dialer), [Aircall](https://aircall.io)

### Leads (`/app/leads`)
- **Layout:** Table + right drawer (timeline, calls, notes, consent)  
- **Prominent:** Search, saved views, import button  
- **Pattern:** [Twenty record page](https://github.com/twentyhq/twenty)

### Import wizard
- **Layout:** 4 steps with progress; preview table with error rows highlighted  
- **Prominent:** Duplicate policy radio (skip/overwrite/merge)  
- **Pattern:** [SprintCRM](https://github.com/brenychstudio/SprintCRM)

---

## Suggested implementation order (after user approval)

1. **Foundation** (security, i18n, import fix, demo honesty)  
2. **MVP telephony** (when VoIP credentials ready)  
3. **Campaign + hopper + compliance hardening**  
4. **Agent desktop polish (Option D, drawer, notifications)**  
5. **Production supervisor + recordings + FR compliance**  
6. **Growth integrations + onboarding**  
7. **Advanced (each behind decision gate)**  

**Wait for explicit "implement Phase N" before coding.**
