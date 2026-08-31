# AtlasCall — Missing Features (Deep Research)

**Created:** 2026-08-31  
**Phase:** Research only — no implementation  
**Companion:** [`REFERENCE_MATRIX_V2.md`](./REFERENCE_MATRIX_V2.md)

Priority: **P0** Critical · **P1** High · **P2** Future · **P3** Nice · **?** Decision required

---

## SUPER ADMIN (Platform `/platform`)

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| SA-1 | Audit log viewer (login, approve, reset password, suspend) | Compliance, support forensics | Platform admin | [ForgeStack](https://github.com/juano-morello/ForgeStack), [Quartz](https://github.com/Quartz-Solutions/saas) | P1 | M | Audit read API | **Build** — writes exist, no UI |
| SA-2 | Platform support inbox (all tenant tickets) | Operate SaaS; user chose tenant→platform model | Platform admin | [Chatwoot](https://github.com/chatwoot/chatwoot) | P1 | M | Support API | **Build** — redirect platform away from `/app/support` today |
| SA-3 | Cross-tenant usage/billing overview | See who consumes minutes/seats | Platform admin | [LastSaaS](https://github.com/LSDWor/lastsaas) | P2 | M | Billing metering | **Build** after usage tracking |
| SA-4 | Impersonate tenant admin (audited, time-limited) | Debug without password access | Platform admin | [Quartz](https://github.com/Quartz-Solutions/saas) | P2 | M | Audit | **Defer** — human decision |
| SA-5 | System health dashboard (API, DB, Redis, telephony) | Ops visibility beyond public /health | Platform admin | [LastSaaS](https://github.com/LSDWor/lastsaas) | P2 | S | Health API | **Build** |
| SA-6 | Email on registration approve/reject | Tenant admin knows outcome | Platform admin | [Maestro](https://github.com/danidoble/maestro) | P1 | M | SMTP | **Build** with email adapter |
| SA-7 | GDPR export/purge per tenant | EU SaaS requirement | Platform admin | [Quartz](https://github.com/Quartz-Solutions/saas) | P2 | L | Legal review | **Defer** until EU customers |

---

## CLIENT ADMIN (TENANT_ADMIN)

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| CA-1 | Role-based dashboard (KPIs, not demo charts) | Admin landing must reflect reality | Tenant admin | [Twenty](https://github.com/twentyhq/twenty) | P0 | M | Reports API | **Build** |
| CA-2 | Org profile settings (name, timezone, business hours) | Campaign/compliance need TZ | Tenant admin | [Wazo](https://github.com/wazo-platform/wazo-ui) | P1 | M | Settings API | **Build** |
| CA-3 | User invite-by-email (no temp password handoff) | Secure onboarding | Tenant admin | [saas-root](https://github.com/ohenriquesilvar/saas-root) | P1 | M | Email | **Build** |
| CA-4 | User deactivate/delete with ownership transfer | Offboarding | Tenant admin | [React Admin](https://github.com/marmelab/react-admin) | P1 | S | Users API | **Build** |
| CA-5 | Team/queue structure (supervisor → agents) | Reporting and assignment | Tenant admin | [GOautodial](https://github.com/goautodial/v4.0) | P2 | L | Schema | **Defer** — ? decision |
| CA-6 | Custom dispositions list | Industry-specific outcomes | Tenant admin | [VICIdial](https://github.com/inktel/Vicidial) | P1 | M | Dialer | **Build** |
| CA-7 | API keys + webhook config UI | Integrations | Tenant admin | [Astradial](https://github.com/astradial/astradial) | P1 | L | Webhooks | **Build** |
| CA-8 | Onboarding wizard (numbers → campaign → agents) | Time-to-first-call | Tenant admin | [Aircall](https://aircall.io) | P1 | M | Modules | **Build** |

---

## SUPERVISOR

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| SU-1 | Real-time wallboard (agent state, campaign stats) | Minute-by-minute ops | Supervisor | [OpDesk](https://github.com/Ibrahimgamal99/OpDesk) | P1 | M | WebSocket/SSE | **Build** |
| SU-2 | Filter wallboard by team/campaign | Focus during peaks | Supervisor | [Five9 Supervisor Desktop](https://www.five9.com/products/capabilities/supervisor-desktop) | P1 | S | Live API | **Build** |
| SU-3 | Listen / whisper / barge on live calls | Coaching | Supervisor | [Aircall](https://aircall.io), [CloudTalk](https://www.cloudtalk.io) | P2 | L | Telephony | **Defer** until VoIP — ? decision |
| SU-4 | QA scorecards on recordings | Quality program | Supervisor | [Five9 WFO](https://www.five9.com) | P3 | XL | Recordings | **Do not build** early |
| SU-5 | Callback queue oversight (team view) | Ensure SLAs | Supervisor | [VICIdial](https://github.com/inktel/Vicidial) | P1 | S | Callbacks | **Build** |
| SU-6 | Agent performance snapshot (today) | Daily standups | Supervisor | [OpDesk KPIs](https://github.com/Ibrahimgamal99/OpDesk) | P1 | M | Reports | **Build** |
| SU-7 | Dedicated supervisor nav (not admin clone) | Reduce clutter | Supervisor | [OMniLeads](https://github.com/alejandrozf/ominicontacto) | P1 | S | RBAC nav | **Build** |

---

## AGENT

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| AG-1 | Live SIP/WebRTC softphone (not simulated) | Real calling | Agent | [Open Cold Dialer](https://github.com/6t9xstar/Open-Cold-Dialer), [react-sip-kit](https://github.com/shervin-ghajar/react-sip-kit) | P0 | M | VoIP + SIP_* | **Build** when credentials exist |
| AG-2 | Call state machine UI (ringing→connected→wrap-up) | Reduce confusion | Agent | [DialerJazz](https://github.com/moazzam-07/DialerJazz) | P0 | M | Telephony events | **Build** |
| AG-3 | Disposition → API persist + lead status | Data integrity | Agent | [VICIdial](https://github.com/inktel/Vicidial) | P0 | S | Dialer wrap-up | **Verify/enforce** in live mode |
| AG-4 | Callback quick chips + custom datetime | Speed (partially done) | Agent | [OpenTeleCRM](https://github.com/iamsrishanth/OpenTeleCRM) | P1 | S | — | **Extend** |
| AG-5 | Personal script copy editable during call (Option D) | User decision locked | Agent | User + [Open Cold Dialer](https://github.com/6t9xstar/Open-Cold-Dialer) | P0 | M | Scripts API | **Build** |
| AG-6 | Ready / Not-Ready + pause reason codes | Supervisor visibility | Agent | [OpDesk](https://github.com/Ibrahimgamal99/OpDesk) | P1 | M | Presence | **Build** |
| AG-7 | Wrap-up timer (min/max ACW) | Pacing + compliance | Agent | [GOautodial](https://www.goautodial.com/) | P1 | S | Dialer | **Build** |
| AG-8 | Next-lead preview (preview dial mode) | Agent preparation | Agent | [ICTDialer](https://github.com/ictinnovations/ictdialer) | P1 | M | Hopper | **Build** |
| AG-9 | Per-call notes (distinct from lead notes) | QA traceability | Agent | [Atomic CRM](https://github.com/marmelab/atomic-crm) | P1 | S | Calls API | **Build** |
| AG-10 | Audio device selector + reconnect | WebRTC reliability | Agent | [react-sip-kit](https://github.com/shervin-ghajar/react-sip-kit) | P1 | S | Softphone | **Build** |
| AG-11 | Transfer (warm/cold) | Escalation | Agent | [Aircall](https://aircall.io) | P2 | L | Telephony | **Defer** post-MVP |
| AG-12 | Training/sandbox mode | New hire safety | Agent | SPEC | P2 | M | Demo data | **Defer** |

---

## CALLING / TELEPHONY

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| TL-1 | Production Twilio/Telnyx end-to-end | Core product promise | All | [Comcent CE](https://github.com/comcent-io/comcent-ce) | P0 | L | Credentials | **Build** when user buys VoIP |
| TL-2 | Inbound call handling | Blended campaigns | Admin | [GOautodial](https://github.com/goautodial/v4.0) | P2 | XL | IVR | **Defer** — ? decision |
| TL-3 | Carrier webhooks (ringing, answered, hangup) | State sync | System | [CallCenter CRM](https://github.com/ChorshanbiyevElbek/callcenter-crm) | P0 | M | Telephony | **Build** |
| TL-4 | AMD (answering machine detection) | Outbound efficiency | Admin | [ICTDialer](https://github.com/ictinnovations/ictdialer) | P2 | L | Carrier | **Defer** — ? decision |
| TL-5 | Call recording from carrier | Compliance + QA | Admin | [OpDesk](https://github.com/Ibrahimgamal99/OpDesk) | P0 | L | Storage | **Build** post-VoIP |
| TL-6 | Unified softphone + server dialer state | Avoid double truth | System | [Open Cold Dialer](https://github.com/6t9xstar/Open-Cold-Dialer) | P0 | L | Architecture | **Build** |
| TL-7 | DTMF send/receive | IVR navigation | Agent | [sip.js](https://sipjs.com/) | P1 | S | Softphone | **Build** |

---

## AUTODIALER

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| AD-1 | Durable Redis/DB hopper per campaign | Scale + crash recovery | System | [Capellia](https://codeberg.org/gofonia/livekitcallcenter) | P0 | M | Redis, worker | **Build** |
| AD-2 | Enforce campaign RUNNING before dial | Safety | System | [VICIdial](https://github.com/inktel/Vicidial) | P0 | S | Campaigns | **Build** |
| AD-3 | Duplicate-call prevention (same lead) | Compliance | System | [VICIdial](https://github.com/inktel/Vicidial) | P0 | M | Hopper locks | **Build** |
| AD-4 | Retry rules per disposition | Productivity | Admin | [VICIdial](https://github.com/inktel/Vicidial) | P1 | M | Campaigns | **Build** |
| AD-5 | Predictive/ratio dialing | High-volume outbound | Admin | [ICTDialer](https://github.com/ictinnovations/ictdialer) | P2 | XL | Telephony | **Defer** — ? decision |
| AD-6 | Skip lead in hopper | Agent control | Agent | [OpenTeleCRM](https://github.com/iamsrishanth/OpenTeleCRM) | P1 | S | — | **Done** |
| AD-7 | Honest demo banner when mock telephony | Trust | All | Command §23 | P0 | S | — | **Build** |

---

## LEADS

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| LD-1 | Lead detail drawer + activity timeline | Context at speed | Agent, Admin | [Twenty](https://github.com/twentyhq/twenty) | P0 | M | Leads API | **Build** |
| LD-2 | Import: persist jobs to DB + history UI | Ops audit | Admin | [SprintCRM](https://github.com/brenychstudio/SprintCRM) | P0 | M | Worker | **Build** — fix in-memory bug |
| LD-3 | Import: skip vs overwrite duplicates UI | Data safety | Admin | [SpecterCRM](https://github.com/svensson00/SpecterCRM) | P0 | M | Import | **Build** |
| LD-4 | Import: invalid row preview before commit | Prevent bad data | Admin | [shadcn-import-csv](https://github.com/tsutsu3/shadcn-admin-kit-import-csv) | P0 | M | Import | **Build** |
| LD-5 | Saved filters / views | Daily workflow | Admin | [Twenty](https://github.com/twentyhq/twenty) | P1 | M | Leads UI | **Build** |
| LD-6 | Bulk assign/tag/export/delete | Admin efficiency | Admin | [EspoCRM](https://github.com/espocrm/espocrm) | P1 | M | Leads API | **Build** |
| LD-7 | Custom fields (admin-defined) | Vertical flexibility | Admin | [EspoCRM](https://github.com/espocrm/espocrm) | P2 | L | Schema | **Defer** |
| LD-8 | Merge duplicate leads | Data hygiene | Admin | [SpecterCRM](https://github.com/svensson00/SpecterCRM) | P2 | M | Dedup | **Build** |
| LD-9 | Consent fields enforced in UI | France/GDPR | Admin | SPEC | P0 | M | Compliance | **Build** |
| LD-10 | XLSX import | EU business norm | Admin | [SprintCRM](https://github.com/brenychstudio/SprintCRM) | P2 | S | Import lib | **Build** |

---

## CAMPAIGNS

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| CP-1 | Calling windows + holiday calendar | Legal dialing hours | Admin | [VICIdial](https://github.com/inktel/Vicidial) | P0 | M | Timezone | **Build** |
| CP-2 | Max attempts / contact frequency caps | Harassment prevention | Admin | [VICIdial](https://github.com/inktel/Vicidial) | P0 | S | Dialer | **Build** |
| CP-3 | Bind script + caller ID + number pool | Operational package | Admin | [GOautodial](https://github.com/goautodial/v4.0) | P0 | M | Scripts, Numbers | **Build** |
| CP-4 | Campaign clone / archive | Admin speed | Admin | [GOautodial](https://github.com/goautodial/v4.0) | P2 | S | Campaigns | **Build** |
| CP-5 | Pre-flight checklist before RUNNING | Prevent misconfig | Admin | SPEC | P0 | S | Validation | **Build** |
| CP-6 | Full i18n wizard (en/fr/sq) | Market requirement | Admin | — | P0 | M | i18n | **Build** |
| CP-7 | Lead recycling rules | Pipeline efficiency | Admin | [VICIdial](https://github.com/inktel/Vicidial) | P1 | M | Dialer | **Build** |

---

## CALLBACKS

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| CB-1 | Lifecycle UI in demo + real parity | Consistency | Agent | [VICIdial](https://github.com/inktel/Vicidial) | P1 | S | — | **Build** |
| CB-2 | Due/missed/upcoming filters | Prioritization | Agent | [Atomic CRM](https://github.com/marmelab/atomic-crm) | P1 | S | — | **Build** |
| CB-3 | Callback → notification reminder | Don't miss callbacks | Agent | [Chatwoot](https://github.com/chatwoot/chatwoot) | P1 | S | Notifications | **Build** |
| CB-4 | Team vs own visibility (RBAC) | Privacy | Supervisor | RBAC | P1 | S | Callbacks | **Build** |
| CB-5 | Link callback to call/disposition record | Audit trail | Admin | [VICIdial](https://github.com/inktel/Vicidial) | P1 | S | Calls | **Build** |

---

## SCRIPTS

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| SC-1 | Master publish workflow + version history | Controlled changes | Admin | [VICIdial](https://github.com/inktel/Vicidial) | P1 | M | Scripts | **Build** |
| SC-2 | Variable substitution in UI preview | Accuracy | Agent | [VICIdial](https://github.com/inktel/Vicidial) | P1 | S | Leads | **Extend** |
| SC-3 | Supervisor reset agent copy to master | Governance (Option D) | Supervisor | User decision | P1 | S | Scripts | **Build** |
| SC-4 | Conditional script branching | Complex sales | Admin | [Aetherdesk](https://github.com/ncsound919/Aetherdesk-Call-Center) | P2 | L | Scripts | **Defer** — ? |

---

## SALES

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| SL-1 | Sales API (deals/products from schema) | Close loop on calls | Admin | [Frappe CRM](https://github.com/frappe/crm) | P2 | L | — | **Defer** — ? decision |
| SL-2 | Simple kanban (not ERP) | Pipeline visibility | Admin | [Atomic CRM](https://github.com/marmelab/atomic-crm) | P2 | M | API | **Defer** if not core workflow |

---

## REPORTS

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| RP-1 | Connect rate, talk time, conversion KPIs | Ops decisions | Admin | [GOautodial](https://github.com/goautodial/v4.0) | P1 | M | Call data | **Build** |
| RP-2 | Agent leaderboard | Coaching | Supervisor | [OpDesk](https://github.com/Ibrahimgamal99/OpDesk) | P1 | M | Reports | **Build** |
| RP-3 | Campaign performance drill-down | Campaign tuning | Admin | [VICIdial](https://github.com/inktel/Vicidial) | P1 | M | Campaigns | **Build** |
| RP-4 | Export CSV/PDF | External reporting | Admin | [SuiteCRM](https://github.com/SuiteCRM/SuiteCRM-Core) | P2 | M | — | **Build** |
| RP-5 | Scheduled email reports | Passive monitoring | Admin | [EspoCRM](https://github.com/espocrm/espocrm) | P3 | M | Email | **Defer** |

---

## RECORDINGS

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| RC-1 | Capture recordings from telephony | Real archive | Admin | [Comcent CE](https://github.com/comcent-io/comcent-ce) | P0 | L | VoIP | **Build** |
| RC-2 | Retention job (delete after N days) | GDPR/storage cost | Admin | SPEC | P1 | M | Worker | **Build** |
| RC-3 | Transcription (optional) | QA speed | Supervisor | [Dialpad](https://dialpad.com) | P3 | L | AI vendor | **Do not build** native |
| RC-4 | RBAC on playback (agent vs supervisor) | Privacy | Admin | [OpDesk](https://github.com/Ibrahimgamal99/OpDesk) | P1 | S | — | **Verify** |

---

## NUMBERS

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| NM-1 | Live Twilio/Telnyx purchase/release | Real outbound | Admin | [Astradial](https://github.com/astradial/astradial) | P1 | L | Integrations | **Build** with VoIP |
| NM-2 | Assign number to campaign | Caller ID | Admin | [Wazo](https://github.com/wazo-platform/wazo-ui) | P0 | S | Campaigns | **Build** |
| NM-3 | Demo mode mock UI (fix 401) | Demo usability | All | — | P0 | S | authMode | **Build** |
| NM-4 | Local presence / rotation | Answer rate | Admin | [CloudTalk](https://www.cloudtalk.io) | P2 | L | Carrier | **Defer** — ? |

---

## BILLING

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| BI-1 | Stripe webhooks (subscription state) | Payment truth | Platform | [Quartz](https://github.com/Quartz-Solutions/saas) | P0 | M | Stripe | **Build** |
| BI-2 | Increment usage on completed calls | Plan enforcement | System | [LastSaaS](https://github.com/LSDWor/lastsaas) | P1 | M | Calls | **Build** |
| BI-3 | Gate dial on entitlements (configurable) | Revenue protection | System | SPEC | ? | S | Billing | **Human decision** |
| BI-4 | Demo mode billing mock | Demo UX | All | — | P0 | S | authMode | **Build** |
| BI-5 | Invoice list for tenant admin | Self-service | Admin | [Stripe Customer Portal](https://stripe.com) | P2 | S | Stripe | **Build** via portal |

---

## COMPLIANCE

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| CO-1 | Bloctel integration (France) | Legal requirement | System | [SPEC FR](./COMPLIANCE_FRANCE.md) | P0 | L | External API | **Build** |
| CO-2 | Consent rules UI + enforcement | GDPR | Admin | [Capellia DNC](https://codeberg.org/gofonia/livekitcallcenter) | P0 | M | Leads | **Build** |
| CO-3 | Pre-dial block with clear agent message | Agent trust | Agent | [packages/compliance](../packages/compliance) | P0 | S | Dialer | **Enforce** |
| CO-4 | Recording consent modes | EU law | Admin | [Astradial](https://github.com/astradial/astradial) | P1 | M | Recordings | **Build** |

---

## SUPPORT

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| SP-1 | Lightweight tenant→platform messaging | User decision locked | Tenant, Platform | [Chatwoot](https://github.com/chatwoot/chatwoot) | P1 | M | Support | **Build** — not full helpdesk |
| SP-2 | Unread + assign on platform side | Operator workflow | Platform | [Chatwoot](https://github.com/chatwoot/chatwoot) | P1 | M | — | **Build** |
| SP-3 | Public landing #support form | Pre-login contact | Public | Marketing site | P1 | S | — | **Build** |
| SP-4 | SLA / ticket priorities / automations | Enterprise ITSM | — | [Zammad](https://github.com/zammad/zammad) | DNB | XL | — | **Do not build** |

---

## NOTIFICATIONS

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| NT-1 | Real-time delivery (SSE/WebSocket) | Live UX | All | [Novu](https://github.com/novuhq/novu), [DialerJazz](https://github.com/moazzam-07/DialerJazz) | P1 | M | Live | **Build** |
| NT-2 | Categories (callback, campaign, support) | Filter noise | All | [Chatwoot](https://github.com/chatwoot/chatwoot) | P1 | S | — | **Build** |
| NT-3 | Email notifications | Off-app alerts | Agent | [Novu](https://github.com/novuhq/novu) | P2 | M | SMTP | **Defer** — ? |
| NT-4 | User notification preferences | Control | All | [Novu](https://github.com/novuhq/novu) | P2 | M | Settings | **Defer** |

---

## INTEGRATIONS / API / WEBHOOKS

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| IN-1 | Outbound webhooks (call.completed, lead.updated) | Ecosystem | Admin | [Astradial](https://github.com/astradial/astradial) | P1 | L | Worker | **Build** |
| IN-2 | Webhook delivery log + retry | Reliability | Admin | [Quartz](https://github.com/Quartz-Solutions/saas) | P1 | M | Worker | **Build** |
| IN-3 | OpenAPI/Swagger docs | Developer UX | Admin | NestJS | P2 | S | — | **Build** |
| IN-4 | HubSpot/Salesforce sync | CRM bridge | Admin | [Aircall](https://aircall.io) | P2 | L | OAuth | **Defer** — pick one |
| IN-5 | WhatsApp/SMS channels | Omni-channel | — | [OpenTeleCRM](https://github.com/iamsrishanth/OpenTeleCRM) | DNB | XL | — | **Do not build** without decision |

---

## SECURITY

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| SE-1 | PermissionsGuard on every controller | Privilege escalation | System | [OWASP API Security](https://github.com/OWASP/API-Security) | P0 | M | RBAC | **Build** |
| SE-2 | Cross-tenant isolation test suite | Data leaks | System | [OWASP WSTG](https://github.com/OWASP/wstg) | P0 | M | Tests | **Build** |
| SE-3 | Never trust client tenant/role headers | CVE patterns | System | ZS-Admin CVE | P0 | S | — | **Verify** |
| SE-4 | MFA / SSO | Enterprise | All | [LastSaaS](https://github.com/LSDWor/lastsaas) | P2 | L | Auth | **Defer** — ? |
| SE-5 | Rate limiting on auth + dial | Abuse | System | [OWASP ASVS](https://github.com/OWASP/ASVS) | P1 | M | — | **Build** |
| SE-6 | CSRF on cookie auth routes | Web security | System | OWASP | P1 | M | Web | **Verify** |

---

## ONBOARDING / SYSTEM

| # | What | Why | Who | Reference | Pri | Cplx | Deps | Recommendation |
|---|------|-----|-----|-----------|-----|------|------|------------------|
| OB-1 | First-run platform seed + migration docs | Deploy success | Platform | — | P0 | S | — | **Ops** |
| OB-2 | Tenant guided setup | Reduce churn | Admin | [Atomic CRM](https://github.com/marmelab/atomic-crm) | P1 | M | — | **Build** |
| OB-3 | Background worker (import, webhooks, retention) | Async reliability | System | [Parmar](https://github.com/N1KH1LT0X1N/Parmar) | P0 | L | Redis/BullMQ | **Build** |
| OB-4 | Forgot password / email reset | Standard auth | All | [Maestro](https://github.com/danidoble/maestro) | P1 | M | SMTP | **Build** |

---

## TOP 50 MISSING (ranked — cross-module)

1. Production telephony (Twilio/Telnyx) end-to-end — P0  
2. PermissionsGuard everywhere — P0  
3. Cross-tenant isolation tests — P0  
4. Lead detail drawer + timeline — P0  
5. Import job persistence + duplicate policy UI — P0  
6. Campaign calling windows + max attempts — P0  
7. Durable dialer hopper — P0  
8. Dashboard wired to real KPIs — P0  
9. Bloctel / FR compliance — P0  
10. Recording capture pipeline — P0  
11. Stripe webhooks — P0  
12. Background worker queues — P0  
13. Live SIP softphone (with VoIP) — P0  
14. Consent enforcement UI — P0  
15. Campaign pre-flight validation — P0  
16. Bind script + caller ID to campaign — P0  
17. Full i18n campaigns/reports — P0  
18. Demo mode fix (billing/numbers 401) — P0  
19. Honest demo/live banners — P0  
20. Carrier webhooks for call state — P0  
21. Platform support inbox — P1  
22. Audit log viewer — P1  
23. WebSocket/SSE wallboard — P1  
24. Ready/Not-Ready pause codes — P1  
25. Wrap-up timer — P1  
26. Custom dispositions — P1  
27. Callback notifications — P1  
28. Retry rules per disposition — P1  
29. Reports KPI drill-downs — P1  
30. Usage metering on calls — P1  
31. Outbound webhooks — P1  
32. User invite-by-email — P1  
33. Org timezone/business hours — P1  
34. Supervisor dedicated nav — P1  
35. Per-call notes — P1  
36. Audio device + reconnect — P1  
37. Forgot password flow — P1  
38. Email on registration approval — P1  
39. Recording retention job — P1  
40. Rate limiting — P1  
41. Saved lead filters — P1  
42. Bulk lead actions — P1  
43. Onboarding wizard — P1  
44. XLSX import — P2  
45. Predictive dialing — P2 (?)  
46. Spy/whisper/barge — P2 (?)  
47. Sales module API — P2 (?)  
48. MFA/SSO — P2 (?)  
49. Impersonation — P2 (?)  
50. Local presence / caller ID rotation — P2 (?)

**Total documented gaps:** 145+ (see also [`MISSING_FEATURES_BACKLOG.md`](./MISSING_FEATURES_BACKLOG.md))
