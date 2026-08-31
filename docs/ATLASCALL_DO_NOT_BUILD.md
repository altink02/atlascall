# AtlasCall — Do Not Build List

**Created:** 2026-08-31  
**Phase:** Research only  
**Principle:** A strong product is defined by what it refuses to build.

This list captures features found in competitors or open-source projects that would **unnecessarily complicate AtlasCall**, duplicate existing plans poorly, or distract from the core outbound call-center + CRM mission.

---

## Category 1 — Enterprise / WFM bloat

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| Full workforce management (scheduling, shift bids, time-off disputes) | Five9, Genesys, NICE | XL scope; not MVP; hire WFM vendor integration later if ever |
| QA scorecards + calibration sessions | Five9 WFO, Talkdesk | Needs recordings + dedicated QA team; defer until recordings mature |
| Desktop screen recording of agents | Five9 | Privacy/legal complexity; not core |
| Predictive workforce forecasting | Genesys | Data science product inside product |
| Multi-site geographic redundancy UI | Kazoo | Infrastructure concern, not product UI |

---

## Category 2 — Omni-channel sprawl

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| WhatsApp outbound dialer (Baileys) | OpenTeleCRM | Channel complexity, Meta policy, support burden |
| SMS blast campaigns | GOautodial, ICTDialer | Different compliance regime; user has not requested |
| Email as agent queue channel | VICIdial, Five9 | AtlasCall is dialer-first; email CRM is separate product |
| Live chat widget for end customers | Chatwoot, Bytedesk | AtlasCall support model is tenant→platform, not customer chat |
| Social messaging (Facebook, Telegram) | FreeScout modules | Not call-center core |
| AI voice bots / IVR builder | Astradial, Comcent CE, Unpod | User has not approved AI calling; large telephony scope |
| Video calling / conferencing | react-sip-kit, RingCentral | Out of scope for outbound sales dialer |

---

## Category 3 — Full helpdesk / ITSM

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| Full Zendesk-class ticketing (SLA, automations, KB) | Zammad, UVdesk, osTicket | User chose lightweight tenant→platform messaging |
| Customer-facing support portal | FreeScout end-user portal | AtlasCall customers are tenants, not ticket submitters to each other |
| Canned response macros library (100+) | Zammad | Overkill for platform operator inbox |
| Multi-mailbox IMAP sync engine | FreeScout | Email infra product; use external helpdesk if needed |
| Satisfaction CSAT surveys on every ticket | FreeScout module | Not aligned with internal support use case |

---

## Category 4 — ERP / accounting

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| Invoicing, inventory, POs | ERPNext | SPEC explicitly avoids ERP |
| Payroll integration | SuiteCRM extensions | Not call center |
| Tax/VAT filing | ERPNext | Billing uses Stripe; not ERP |
| Full accounting ledger | Frappe ERP | Stripe is source of truth for subscriptions |

---

## Category 5 — Telephony platform replacement

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| Become a PBX (FreePBX module parity) | FreePBX, Wazo, Issabel | Adapter pattern only; user buys VoIP |
| Self-hosted Asterisk/FreeSWITCH admin | Issabel, Comcent CE | Ops burden; use cloud API (Twilio/Telnyx) |
| SIP trunk provisioning UI | Kazoo | Carrier-specific; integrate don't replicate |
| Fax / voice broadcast at scale | ICTDialer | Different product vertical |
| Custom dialplan visual editor | FreePBX | Telecom expert tool; not SaaS UX |

---

## Category 6 — CRM overreach

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| Full Salesforce alternative | Twenty, SuiteCRM | AtlasCall = call-center CRM, not general CRM |
| Marketing automation (email drips) | HubSpot | Different buyer |
| Complex deal forecasting ML | SpecterCRM | Sales module is optional/deferred |
| Document management / e-sign | EspoCRM plugins | Integrate DocuSign if needed |
| Project management / tasks | Frappe | Scope creep |

---

## Category 7 — AI feature creep

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| Real-time AI agent assist on every call | Dialpad, Five9 | Cost, latency, user has not approved |
| Autonomous AI dialer agents | Aetherdesk, Unpod | Explicitly out of scope until user says yes |
| AI lead scoring ML models | Exodus AI Dialer | Start with rule-based scoring |
| Conversation sentiment dashboards | Comcent CE | Needs transcription pipeline first |
| LLM script generation in prod | Various | OK as admin helper later; not core dial path |

---

## Category 8 — Duplicate / wrong architecture

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| Rebuild on Django/VICIdial stack | OMniLeads | Current Nest+Next monorepo is correct |
| Copy GPL dialer code | VICIdial, GOautodial | License contamination |
| Separate mobile native apps (iOS/Android) | GOautodial apps | PWA/responsive web first |
| Low-code admin builder | Appsmith embedded | Maintain typed React admin |
| Second notification product (self-host Novu) | Novu | Build simple in-app first; Novu optional later |

---

## Category 9 — Premature enterprise security theater

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| ABAC policy engine with visual editor | Enterprise IAM | Fixed RBAC sufficient for 4 roles |
| Hardware security key enrollment UI | Some Java boilerplates | MFA TOTP is enough for v1 |
| On-prem air-gapped deployment mode | VICIdial | SaaS-first; self-host is Render/Vercel |
| Blockchain audit trail | — | Absurd for this product |

---

## Category 10 — UX anti-patterns from legacy dialers

| Feature | Seen in | Why NOT for AtlasCall |
|---------|---------|----------------------|
| VICIdial agent screen density (50 fields) | VICIdial | Agents need simplicity |
| Expose campaign hopper internals to agents | VICIdial | Admin/supervisor only |
| Manual lead ID entry for agents | Legacy dialers | Always present next lead |
| Terminal-style disposition codes | Old ACD | Human-readable dispositions |

---

## TOP 20 — Explicit "Do Not Build" (ranked)

1. **Full WFM / scheduling suite** — Five9-level scope creep  
2. **WhatsApp/SMS omni-channel dialer** — policy + maintenance  
3. **Zendesk-class ITSM** — wrong support model  
4. **Self-hosted PBX admin (FreePBX parity)** — user buys VoIP API  
5. **AI autonomous calling agents** — not approved  
6. **GPL code import from VICIdial/GOautodial** — legal risk  
7. **ERP/accounting module** — Stripe + SPEC boundary  
8. **Native iOS/Android dialer apps** — web-first  
9. **Video conferencing** — out of scope  
10. **Fax/voice broadcast product** — different vertical  
11. **Marketing email automation** — HubSpot territory  
12. **Custom ABAC policy designer** — RBAC is enough  
13. **Embedded low-code Appsmith** — wrong architecture  
14. **Customer-facing chat widget for tenants' customers** — not B2B2C support model  
15. **Real-time screen spy on agent desktop** — privacy  
16. **Blockchain/compliance gimmicks** — no value  
17. **Duplicate OpenTeleCRM WhatsApp stack** — channel risk  
18. **Full SuiteCRM report builder** — start with 8 standard reports  
19. **Multi-region PBX failover UI** — infra not product  
20. **Rebuild monorepo on Django** — sunk cost wrong

---

## When to revisit

Re-evaluate a "do not build" item **only** when:

1. User explicitly requests it in writing  
2. Paying customers block deals without it  
3. A simpler integration (Stripe portal, Twilio, Chatwoot embed) cannot substitute  

Until then: **say no**.
