# AtlasCall — Reference Matrix V2 (Deep Product Research)

**Created:** 2026-08-31  
**Phase:** Research only — **no implementation**  
**Extends:** [`REFERENCE_MATRIX.md`](./REFERENCE_MATRIX.md), [`GITHUB_REFERENCES_EXTENDED.md`](./GITHUB_REFERENCES_EXTENDED.md)  
**Live app:** https://web-five-rho-47.vercel.app/

---

## How to read this matrix

| Column | Meaning |
|--------|---------|
| **AtlasCall has?** | Yes / Partial / Demo / No |
| **Quality** | Production-ready / Functional / Stub / Broken / Missing |
| **Priority** | P0 Critical · P1 High · P2 Future · P3 Nice · DNB Do Not Build · ? Decision |
| **Complexity** | S (days) · M (1–2 wks) · L (3–6 wks) · XL (quarter+) |
| **Human decision?** | Yes = needs product owner sign-off before build |

**Quality legend:** Do not trust UI alone — verified against API + DB + authMode wiring (2026-08-31 codebase audit).

---

## Repositories researched (total: 62)

### Tier 1 — Original command (19)
OMniLeads · GOautodial · VICIdial · OpDesk · Issabel Call Center · Wazo · FreePBX · Kazoo · Twenty · EspoCRM · SuiteCRM · Atomic CRM · Frappe CRM · ERPNext · Chatwoot · Zammad · Appsmith · React Admin · Refine

### Tier 2 — Prior extended catalog (15)
Open Cold Dialer · DialerJazz · CallCenter CRM · OpenTeleCRM · ICTDialer · Capellia/LiveKit CC · Exodus AI Dialer · Parmar · Asterisk CC PBX · Queue Callback v17 · react-admin-import-csv · shadcn-admin-kit-import-csv · Novu · ForgeStack · saas-root · saas-multi-tenant-starter

### Tier 3 — New discoveries (this research, 28)
Unpod · Astradial · Comcent CE · Aetherdesk · Bytedesk · SpecterCRM · Contrack · SprintCRM · Maestro · laravel-tenant-kit · Quartz-Solutions/saas · LastSaaS · boilerplate-saas-java · FreeScout · UVdesk · osTicket · react-sip-kit · react-sipjs · React-Phone · OWASP WSTG/ASVS/API-Security (standards) · Kavkom (commercial) · Aircall · CloudTalk · JustCall · Five9 · Talkdesk · Genesys Cloud · Twilio Flex · HubSpot · Intercom · Zendesk

---

## A. Complete module inventory (AtlasCall today)

| Module | Status | Quality | Notes |
|--------|--------|---------|-------|
| Authentication | Exists | Functional | JWT, lockout, refresh; no MFA/SSO/forgot-password |
| User management | Partial | Functional | CRUD minus delete/invite |
| Roles | Partial | Functional | Fixed enum; no custom roles/teams |
| Tenants | Partial | Functional | Org isolation; no tenant self-service org profile |
| Platform super admin | Partial | Functional | Approvals, suspend, reset password; no audit UI/impersonate |
| Client admin | Partial | Stub | Uses generic dashboard (demo) |
| Supervisor | Partial | Stub | Live page exists; no coaching/monitoring telephony |
| Agent | Partial | Functional | Real dialer wrap-up; softphone simulated without SIP env |
| Dashboard | Demo | Stub | Static charts; not wired to reports API |
| Agent desktop | Partial | Functional | Lead, script, disposition, callbacks; transfer/hold UI-only |
| Autodialer | Partial | Functional | Preview/progressive API; mock telephony; no predictive |
| Calling | Partial | Stub | Mock default; Twilio adapter env-gated |
| Callbacks | Partial | Functional | Full API; UI demo in demo mode |
| Leads | Partial | Functional | CRUD + import; job history broken (in-memory vs DB) |
| Bulk import | Partial | Broken | CSV works; history endpoint empty; no XLSX |
| Campaigns | Partial | Functional | Full API; UI hybrid demo/live |
| Scripts | Partial | Functional | CRUD + agent copy API; Option D partially wired |
| Sales | Demo | Missing | UI only; no API |
| Reports | Partial | Stub | Summary API; drill-downs static |
| Recordings | Partial | Stub | List/playback; no capture pipeline |
| Numbers | Partial | Functional | Mock catalog; demo mode 401 |
| Billing | Partial | Stub | Stripe checkout; no webhooks/usage increment |
| Compliance | Partial | Functional | Suppression + pre-dial; consent UI placeholder |
| Support | Partial | Functional | Tenant tickets; no platform inbox |
| Notifications | Partial | Functional | DB + bell UI (real mode); no email/push |
| Settings | Partial | Functional | Profile/password real; org settings links only |
| System status | Exists | Functional | Public /health |
| Profile | Partial | Functional | Name/email; no avatar |
| Registration/approval | Exists | Functional | Pending flow; no email on approve |
| Password mgmt | Partial | Functional | Change + admin reset; no forgot flow |
| Email mgmt | Missing | Missing | Integration catalog only |
| Audit logs | Partial | Stub | Write-only; no read API/UI |
| API | Exists | Functional | Nest REST; no OpenAPI/public keys |
| Webhooks | Missing | Missing | Not implemented |
| Integrations | Partial | Functional | Platform admin store; Twilio only live adapter |
| Telephony | Partial | Stub | Mock default |
| WebRTC/SIP | Partial | Stub | sip.js panel; needs SIP_* env |

---

## B. Feature matrix (selected rows — full backlog in ATLASCALL_MISSING_FEATURES.md)

| Module | Feature | Has? | Quality | Reference | URL | What reference does | Value | User | Pri | Cplx | Deps | Sec | UX | Rec | Decision? |
|--------|---------|------|---------|-----------|-----|---------------------|-------|------|-----|------|------|-----|-----|-----|-----------|
| Agent | Single-screen lead+phone+script+disposition | Partial | Functional | Open Cold Dialer | github.com/6t9xstar/Open-Cold-Dialer | SIP.js softphone beside script | P0 | Agent | P0 | M | Telephony | Med | High | Build | No |
| Agent | WebRTC/SIP browser dial | Partial | Stub | OpDesk, react-sip-kit | github.com/Ibrahimgamal99/OpDesk | WebRTC registration, reconnect | P0 | Agent | P0 | M | VoIP creds | High | High | Build when VoIP bought | No |
| Agent | Mute/hold/transfer/DTMF | Partial | Stub | Aircall, CloudTalk | aircall.io | Standard call controls | P1 | Agent | P1 | M | Live telephony | Low | High | Build post-VoIP | No |
| Agent | Ready/Not-Ready + pause codes | No | Missing | VICIdial, OpDesk, Capellia | github.com/alejandrozf/ominicontacto | Supervisor sees agent state | P1 | Agent, Supervisor | P1 | M | Presence API | Low | High | Build | No |
| Agent | Wrap-up timer + ACW enforcement | No | Missing | Five9, GOautodial | goautodial.com | Prevents immediate next dial | P1 | Agent | P1 | S | Dialer | Low | Med | Build | No |
| Agent | Personal script copy (Option D) | Partial | Functional | User decision | — | Agent edits own copy only | P0 | Agent | P0 | M | Scripts API | Low | High | Build | No (locked) |
| Autodialer | Predictive/ratio dial engine | No | Missing | VICIdial, ICTDialer, Capellia | github.com/ictinnovations/ictdialer | Multi-line pacing, abandon rate | P2 | Admin | P2 | XL | Telephony, hopper | High | Med | Defer | **Yes** |
| Autodialer | Redis hopper FIFO | Partial | Stub | Capellia, Parmar | codeberg.org/gofonia/livekitcallcenter | Campaign lead queue | P0 | System | P0 | M | Worker | Med | Med | Build | No |
| Autodialer | Retry rules per disposition | No | Missing | VICIdial | github.com/inktel/Vicidial | Auto-recycle no-answer | P1 | Admin | P1 | M | Campaigns | Low | Med | Build | No |
| Callbacks | Quick schedule chips (1h/3h/tomorrow) | Yes | Functional | OpenTeleCRM | github.com/iamsrishanth/OpenTeleCRM | Faster callback creation | P1 | Agent | P1 | S | — | Low | High | Done | No |
| Callbacks | Reminder → notification | Partial | Stub | Chatwoot | github.com/chatwoot/chatwoot | Due callback alerts | P1 | Agent | P1 | S | Notifications | Low | High | Build | No |
| Leads | Import wizard map/validate/preview | Partial | Functional | SprintCRM, shadcn-import | github.com/brenychstudio/SprintCRM | Professional import UX | P0 | Admin | P0 | M | Worker | Med | High | Build | No |
| Leads | Duplicate skip/overwrite policy | Partial | Stub | SpecterCRM, Twenty issues | github.com/svensson00/SpecterCRM | Data safety on re-import | P0 | Admin | P0 | M | Import | Med | High | Build | No |
| Leads | Lead detail drawer + timeline | No | Missing | Twenty, EspoCRM | github.com/twentyhq/twenty | Context without navigation | P0 | Agent, Admin | P0 | M | Leads API | Low | High | Build | No |
| Leads | XLSX import | No | Missing | SprintCRM | github.com/brenychstudio/SprintCRM | Excel is common in FR/EU | P2 | Admin | P2 | S | Import | Low | Med | Build | No |
| Campaigns | Calling windows + timezone | No | Missing | VICIdial | github.com/inktel/Vicidial | Legal/compliance pacing | P0 | Admin | P0 | M | Compliance | High | Med | Build | No |
| Campaigns | Max attempts per lead | No | Missing | VICIdial | github.com/inktel/Vicidial | Prevents harassment | P0 | Admin | P0 | S | Dialer | High | Low | Build | No |
| Campaigns | Emergency stop all | Partial | Demo | SPEC | — | Kill switch | P1 | Admin | P1 | S | Campaigns | Med | High | Build | No |
| Scripts | Objection sections + variables | Partial | Functional | Open Cold Dialer | github.com/6t9xstar/Open-Cold-Dialer | In-call guidance | P1 | Agent | P1 | S | — | Low | High | Extend | No |
| Scripts | Conditional branching | No | Missing | VICIdial, Aetherdesk | github.com/ncsound919/Aetherdesk-Call-Center | Dynamic script paths | P2 | Admin | P2 | L | Scripts | Low | Med | Defer | **Yes** |
| Sales | Pipeline/deals API | No | Missing | Atomic CRM, Frappe CRM | github.com/marmelab/atomic-crm | Post-call revenue tracking | P2 | Admin | P2 | L | Leads | Low | Med | Defer | **Yes** |
| Reports | Connect/answer/conversion KPIs | Partial | Stub | GOautodial, OpDesk | github.com/goautodial/v4.0 | Real ops metrics | P1 | Admin, Supervisor | P1 | M | Call data | Low | High | Build | No |
| Reports | Export CSV/PDF | No | Missing | SuiteCRM | github.com/SuiteCRM/SuiteCRM-Core | Compliance reporting | P2 | Admin | P2 | M | Reports | Low | Med | Build | No |
| Recordings | Telephony→recording capture | No | Missing | OpDesk, Comcent CE | github.com/comcent-io/comcent-ce | QA + compliance proof | P0 | Admin | P0 | L | Telephony, storage | High | Med | Build post-VoIP | No |
| Recordings | Signed playback URLs | Yes | Functional | OpenTeleCRM pattern | — | Secure streaming | P1 | Supervisor | P1 | S | — | High | Med | Done | No |
| Recordings | Retention policy enforcement | Partial | Stub | Five9, SPEC | — | Auto-delete after N days | P1 | Admin | P1 | M | Worker | Med | Low | Build | No |
| Numbers | Live carrier catalog (Twilio/Telnyx) | Partial | Stub | Wazo, Astradial | github.com/astradial/astradial | Buy/release real DIDs | P1 | Admin | P1 | L | Integrations | Med | Med | Build when VoIP | No |
| Numbers | Caller ID rotation / local presence | No | Missing | CloudTalk, VICIdial | cloudtalk.io | Answer rate optimization | P2 | Admin | P2 | L | Numbers | Med | Low | Defer | **Yes** |
| Billing | Stripe webhooks + entitlements sync | Partial | Stub | Quartz, ForgeStack | github.com/Quartz-Solutions/saas | Payment state truth | P0 | Platform | P0 | M | Stripe | High | Med | Build | No |
| Billing | Usage metering (minutes/seats) | Partial | Stub | LastSaaS | github.com/LSDWor/lastsaas | Plan limits | P1 | Platform | P1 | M | Calls | Med | Low | Build | No |
| Compliance | Bloctel / FR registry check | No | Missing | SPEC FR | docs/COMPLIANCE_FRANCE.md | France market requirement | P0 | System | P0 | L | External API | High | Low | Build | No |
| Compliance | Consent per lead enforced pre-dial | Partial | Functional | Capellia DNC | codeberg.org/gofonia/livekitcallcenter | GDPR/TCPA | P0 | System | P0 | M | Leads | High | Med | Build | No |
| Support | Tenant → platform inbox | Partial | Stub | Chatwoot | github.com/chatwoot/chatwoot | SaaS operator support | P1 | Tenant, Platform | P1 | M | Support API | Med | High | Build | No (locked: both) |
| Support | Full Zendesk clone | No | Missing | Zammad, FreeScout | github.com/freescout-help-desk/freescout | Enterprise helpdesk | DNB | — | DNB | XL | — | — | — | **Do not build** | No |
| Notifications | In-app center (bell, unread) | Partial | Functional | Chatwoot, Novu | github.com/novuhq/novu | User alerts | P1 | All | P1 | M | — | Low | High | Extend | No |
| Notifications | Email/push for callbacks | No | Missing | Novu | github.com/novuhq/novu | Off-screen reminders | P2 | Agent | P2 | M | SMTP | Med | Med | Defer | **Yes** |
| Platform | Impersonate tenant (audited) | No | Missing | Quartz, ForgeStack | github.com/Quartz-Solutions/saas | Support debugging | P2 | Platform | P2 | M | Audit | High | Med | Defer | **Yes** |
| Platform | Audit log viewer | No | Missing | ForgeStack, LastSaaS | github.com/juano-morello/ForgeStack | Security/compliance | P1 | Platform | P1 | M | Audit API | High | Med | Build | No |
| Platform | Cross-tenant usage dashboard | No | Missing | Quartz | github.com/Quartz-Solutions/saas | SaaS ops | P2 | Platform | P2 | M | Billing | Med | Med | Build | No |
| Live | WebSocket wallboard | Partial | Stub | OpDesk, DialerJazz | github.com/moazzam-07/DialerJazz | Real-time supervisor view | P1 | Supervisor | P1 | M | SSE/WS | Low | High | Build | No |
| Live | Spy/whisper/barge | No | Missing | Aircall, Five9 | aircall.io | Live coaching | P2 | Supervisor | P2 | L | Telephony | Med | Med | Defer | **Yes** |
| Security | PermissionsGuard all controllers | Partial | Broken | saas-root CASL | github.com/ohenriquesilvar/saas-root | RBAC enforcement | P0 | System | P0 | M | — | **Critical** | Low | Build | No |
| Security | Tenant isolation integration tests | Partial | Stub | OWASP, Quartz | owasp.org | Prevent cross-tenant leaks | P0 | System | P0 | M | — | **Critical** | Low | Build | No |
| Security | MFA / SSO | No | Missing | LastSaaS, Maestro | github.com/LSDWor/lastsaas | Enterprise auth | P2 | All | P2 | L | Auth | High | Med | Defer | **Yes** |
| API | Outbound webhooks + delivery log | No | Missing | Astradial, Quartz | github.com/astradial/astradial | CRM integrations | P1 | Admin | P1 | L | Worker | Med | Low | Build | No |
| API | Public API keys per tenant | No | Missing | LastSaaS | github.com/LSDWor/lastsaas | Partner integrations | P2 | Admin | P2 | M | Auth | High | Low | Defer | **Yes** |
| i18n | Complete en/fr/sq all modules | Partial | Broken | Twenty, SprintCRM | github.com/brenychstudio/SprintCRM | FR/AL markets | P0 | All | P0 | M | — | Low | High | Build | No |
| Onboarding | Guided tenant setup wizard | No | Missing | Aircall, Atomic CRM | aircall.io | Time-to-first-call | P1 | Admin | P1 | M | Campaigns | Low | High | Build | No |
| Onboarding | Agent first-day checklist | No | Missing | Dialpad | dialpad.com | Reduce training time | P2 | Agent | P2 | S | — | Low | High | Build | No |

---

## C. Commercial competitor feature organization (what they show vs hide)

| Product | Agent sees | Supervisor sees | Admin sees | Hidden/complex |
|---------|------------|-----------------|------------|----------------|
| **Aircall** | Minimal dialer, tags, notes, CRM card | Listen/whisper/barge, live queue | Numbers, users, integrations | Telephony routing, SIP |
| **CloudTalk** | Power dialer, dispositions | Wallboard, monitoring | Campaigns, analytics | Carrier config |
| **Five9** | Omnichannel desktop, scripts | WFO, QA scorecards, schedules | IVR, routing, WFM | Enterprise config sprawl |
| **Talkdesk** | AI assist, unified desktop | Real-time dashboards | Studio builder | AI model tuning |
| **Twilio Flex** | Custom plugins | Custom plugins | Twilio Console (separate) | Developer-first |
| **HubSpot** | Calling + CRM record | Team views (not CC-native) | Pipelines, automation | Not a dialer-first product |
| **Kavkom** | FR-focused CC agent UI | Supervision FR | Compliance FR | Regional telephony |

**AtlasCall implication:** Show agents **one screen** (lead, script, phone, disposition). Hide telephony/SIP/integration complexity in admin. Supervisors need **live status** before advanced QA/WFM.

---

## D. GitHub issues — recurring problems (prevention lessons)

| Project | Problem | Root cause | AtlasCall prevention |
|---------|---------|------------|----------------------|
| Twenty #17384/#17457 | CSV import blocked or silent overwrite | No duplicate preview/ policy | Import preview + skip/overwrite choice (SprintCRM pattern) |
| ZS-Admin CVE-2026-16450 | Cross-tenant via X-Tenant-Id header | Client-supplied tenant context | Derive orgId **only** from JWT; never trust headers |
| Attendize GHSA-6c35 | Cross-tenant write via ID in URL | Missing scope on load | Always filter by `organizationId` from session |
| VICIdial (community) | Duplicate dials on crash | No idempotency | Idempotency keys on dial + hopper locks |
| VICIdial (community) | DNC bypass under load | Fail-open suppression | Fail-closed compliance (`packages/compliance`) |
| OpDesk issues | WebRTC audio device swap | Browser permission/state | Device picker + reconnect UX (react-sip-kit) |
| Chatwoot | Notification race/unread drift | Polling vs WS | SSE/WebSocket for live + reconcile on fetch |
| FreePBX modules | Recording exposed without auth | Signed URL missing | HMAC playback (recordings module — done) |
| GOautodial | GPL coupling | License contamination | Patterns only, no code copy |

---

## E. Screen UX research summary (research only)

| Screen | Best-in-class pattern | AtlasCall gap | Reference |
|--------|----------------------|---------------|-----------|
| Platform super admin | Tabbed: Approvals · Tenants · Users · Audit · Health | No audit/usage tabs | Quartz, ForgeStack |
| Client admin dashboard | Role KPIs + quick actions + alerts | Static demo dashboard | Twenty |
| Supervisor live | Wallboard: agent state, queue depth, SLA | Polling partial | OpDesk |
| Agent desktop | Lead header + script left + phone right + disposition footer | Good layout; telephony simulated | Open Cold Dialer |
| Autodialer | State machine visible + honest mode banner | Needs predictive honesty | VICIdial labels, Capellia |
| Leads | Table + drawer timeline + saved views | No drawer | Twenty |
| Campaigns | Short wizard + checklist before run | Long wizard, EN leaks | GOautodial admin |
| Import | 4-step: upload → map → preview → result | History broken | SprintCRM |
| Settings | Profile + org + telephony grouped | Link hub only | Wazo, Twenty |

---

## F. Document cross-links

- Missing features detail: [`ATLASCALL_MISSING_FEATURES.md`](./ATLASCALL_MISSING_FEATURES.md)
- Do-not-build list: [`ATLASCALL_DO_NOT_BUILD.md`](./ATLASCALL_DO_NOT_BUILD.md)
- Roadmap phases: [`ATLASCALL_PRODUCT_ROADMAP_RESEARCH.md`](./ATLASCALL_PRODUCT_ROADMAP_RESEARCH.md)
- Human decisions: [`ATLASCALL_DECISIONS_REQUIRED.md`](./ATLASCALL_DECISIONS_REQUIRED.md)

**No code changes in this phase.**
