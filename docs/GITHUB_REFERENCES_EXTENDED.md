# AtlasCall — Extended GitHub Reference Catalog

**Created:** 2026-08-31  
**Purpose:** Expanded open-source research beyond the original 19 repos  
**Rule:** Product references only — do not copy GPL/AGPL code or proprietary UI  
**Parent:** [`GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md`](./GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md)

---

## User decisions (locked)

| Topic | Decision |
|-------|----------|
| **Agent scripts** | **Option D** — personal script copy per agent/campaign (editable during calls; does not overwrite shared master script) |
| **Support** | Landing `#support` + in-app tenant → platform super admin |
| **Telephony** | User will buy VoIP; mock until credentials |
| **Scope** | Implement full rebuild order eventually; research + missing-feature backlog first |

---

## Tier 1 — Original command list (19 repos)

See [`REFERENCE_MATRIX.md`](./REFERENCE_MATRIX.md) section A.

OMniLeads · GOautodial · VICIdial · OpDesk · Issabel · Wazo · FreePBX · Kazoo · Twenty · EspoCRM · SuiteCRM · Atomic CRM · Frappe CRM · ERPNext · Chatwoot · Zammad · Appsmith · React Admin · Refine

---

## Tier 2 — High-relevance additions (same stack / same modules)

### Call center + dialer + agent desktop

| Repo | URL | Stars | Stack | Why study | AtlasCall modules |
|------|-----|-------|-------|-----------|-------------------|
| **Open Cold Dialer** | https://github.com/6t9xstar/Open-Cold-Dialer | — | React 18, Vite, Express, SQLite, SIP.js, JWT | **Closest architectural cousin** — browser softphone, campaigns, scripts, CSV import, call history, RBAC, REST API, Docker | Agent, Autodialer, Leads, Campaigns, Scripts, Numbers |
| **DialerJazz** | https://github.com/moazzam-07/DialerJazz | — | React 19, Express, PostgreSQL, Telnyx WebRTC, Socket.io | Modern power-dialer UX, swipe UI, disposition workflow, campaign progress | Agent, Autodialer, UX patterns |
| **CallCenter CRM** | https://github.com/ChorshanbiyevElbek/callcenter-crm | — | NestJS, Next.js 14, Asterisk AMI, PostgreSQL, WebSocket | **Same monorepo pattern as AtlasCall** — outbound via SIP trunk, recordings, multi-operator, JWT | Agent, Recordings, Numbers, API design |
| **OpenTeleCRM** | https://github.com/iamsrishanth/OpenTeleCRM | — | NestJS, Next.js, Asterisk ARI, Drizzle RLS, Baileys WhatsApp | Telecalling-first CRM clone; live dialer, callbacks, recordings, multi-tenant | Agent, Callbacks, Leads, Campaigns (future channels: defer WhatsApp) |
| **ICTDialer** | https://github.com/ictinnovations/ictdialer | ~106 | FreeSWITCH, PHP/Angular, GPL | Preview/progressive/predictive modes, multi-tenant dialer, voice broadcast | Autodialer, Campaigns (workflow only) |
| **Capellia / LiveKit Call Center** | https://codeberg.org/gofonia/livekitcallcenter | — | FastAPI, LiveKit SIP, Redis hopper, predictive/ratio dial | Dial methods API, hopper queue, dispositions, pause codes, DNC, callbacks, scripts routes | Autodialer, Campaigns, Compliance |
| **OpDesk (full)** | https://github.com/Ibrahimgamal99/OpDesk | ~41 | React, FastAPI, Asterisk AMI, WebRTC, WebSocket | Real-time panel, spy/whisper/barge, not-ready codes, CDR, recordings, KPIs, mobile push | Live, Supervisor, Agent, Recordings |
| **Exodus AI Dialer** | https://github.com/Javierg720/exodus-ai-dialer | — | FastAPI, Asterisk, React | Auto-disposition, campaign CRUD, lead import, DNC — **defer AI** but study disposition + dashboard layout | Campaigns, Leads, Compliance (not AI) |
| **Parmar** | https://github.com/N1KH1LT0X1N/Parmar | — | FastAPI, React, Twilio, Vapi | CSV upload, durable campaign queue, retries, concurrency — good **queue job pattern** | Leads import, Campaigns queue |
| **Asterisk Call Center PBX** | https://github.com/amratia/Asterisk-Call-Center-and-PBX-Server | — | Asterisk dialplan | Callback automation via call files, post-call survey | Callbacks (telephony-side patterns) |
| **Queue Callback (FreePBX)** | https://github.com/tcreek/queue_callback_v17 | — | PHP, Asterisk 22 | Intelligent callback when agent available, FIFO, retries | Callbacks (inbound queue callback — optional) |

### CRM / leads / import

| Repo | URL | Why study | AtlasCall modules |
|------|-----|-----------|-------------------|
| **react-admin-import-csv** | https://github.com/benwinding/react-admin-import-csv | Column mapping, validateRow, createMany batch, overwrite vs skip | Leads import UX patterns |
| **shadcn-admin-kit-import-csv** | https://github.com/tsutsu3/shadcn-admin-kit-import-csv | Modern shadcn import dialog, collision detection, i18n built-in | Leads import UI (fits our stack) |
| **Novu** | https://github.com/novuhq/novu | Open-source notification infrastructure, inbox component, channels | Notifications (optional self-host) |

### SaaS / multi-tenant / platform admin

| Repo | URL | Why study | AtlasCall modules |
|------|-----|-----------|-------------------|
| **ForgeStack** | https://github.com/juano-morello/ForgeStack | Super admin panel, org suspension, impersonation, audit log, RLS | Platform, Users, Billing |
| **saas-root** | https://github.com/ohenriquesilvar/saas-root | NestJS + Next.js 16, CASL RBAC, org invitations, in-app notifications | Users, Notifications, RBAC |
| **ismailcankaratas/saas-multi-tenant-starter** | https://github.com/ismailcankaratas/saas-multi-tenant-starter | Prisma multi-tenant, Redis, protected routes | Architecture validation |

### Support / inbox

| Repo | URL | Why study | AtlasCall modules |
|------|-----|-----------|-------------------|
| **Chatwoot** | (Tier 1) | Conversation inbox, assignments, unread, team | Support |
| **Zammad** | (Tier 1) | Ticket lifecycle, roles | Support |

### UI patterns (no backend copy)

| Resource | URL | Use for |
|----------|-----|---------|
| shadcn notification blocks | https://www.shadcn.io/blocks/dashboard-notification-center | Notification bell + inbox panel UX |
| StructUI NotificationCenter | https://structui.com/components/notification-center | Mark all read, filter tabs |

---

## Tier 3 — Module → best reference map

| AtlasCall module | Primary refs | Secondary refs | UX refs |
|------------------|-------------|----------------|---------|
| **Agent** | Open Cold Dialer, OpDesk, OMniLeads | DialerJazz, CallCenter CRM | Twenty (layout) |
| **Autodialer** | Capellia, ICTDialer, VICIdial | Open Cold Dialer, GOautodial | DialerJazz |
| **Callbacks** | VICIdial, OpenTeleCRM, Capellia | Queue Callback v17 | Atomic CRM (reminders) |
| **Leads** | Twenty, GOautodial, Open Cold Dialer | EspoCRM, shadcn-import-csv | Twenty tables |
| **Campaigns** | GOautodial, VICIdial, Capellia | Parmar (job queue) | React Admin wizards |
| **Scripts (Option D)** | Open Cold Dialer (templates), VICIdial | OMniLeads | — personal copy pattern |
| **Support** | Chatwoot | Zammad | — |
| **Notifications** | Chatwoot, saas-root, Novu | shadcn blocks | — |
| **Platform admin** | ForgeStack | saas-root | React Admin |
| **Live / Supervisor** | OpDesk | OMniLeads supervision | OpDesk KPIs |
| **Recordings** | OpDesk, CallCenter CRM | OMniLeads | — |
| **Numbers / Telephony** | Wazo, Open Cold Dialer (multi-SIP) | CallCenter CRM (Zadarma) | — |
| **Compliance / DNC** | Capellia `/dnc`, Exodus DNC | VICIdial suppression | — |
| **Reports** | GOautodial, SuiteCRM | OpDesk analytics | Twenty dashboards |
| **Billing** | ForgeStack Stripe | SPEC.md | — |
| **i18n** | shadcn-import-csv (fr), EspoCRM | Twenty | — |

---

## Interesting patterns to adopt (ideas, not code)

### From Open Cold Dialer
- SIP.js browser softphone (Telnyx/Twilio/SignalWire adapter pattern)
- Script templates with objection-handling sections
- Campaign-scoped lead queues
- Call outcome + duration + notes per call log row

### From DialerJazz
- Power-dial sequential mode with premium dark UI
- Real-time stats via Socket.io (our: SSE or WebSocket when live)
- Server-side pagination on all lists

### From CallCenter CRM
- NestJS originates call via AMI; webhook on hangup → update CRM
- MixMonitor recording path per operator/date
- Fail2ban + TLS for SIP security checklist

### From Capellia
- Redis FIFO hopper per campaign: `campaign:{id}:hopper`
- Dial methods: manual / preview / ratio / predictive as enum
- Separate API routes: `/dispositions`, `/pause-codes`, `/dnc`, `/callbacks`, `/scripts`

### From OpDesk
- WebSocket real-time extension + queue state (no polling)
- Agent Ready / Not-Ready with reason codes
- Spy / whisper / barge on live calls (supervisor — needs telephony)
- CDR browser + recording playback + SLA analytics

### From Twenty / Atomic CRM
- Record detail drawer (lead sidebar without leaving list)
- Saved views / filters as first-class
- Minimal empty states, clean table density

### From Chatwoot
- Unified inbox: open / resolved / snoozed
- Assign conversation to agent
- Unread badge + mark all read
- Platform admin sees all tenant inboxes

### From ForgeStack
- Super admin: suspend org, impersonate tenant admin (audit logged)
- Usage limits per plan enforced in middleware

### From react-admin-import-csv / shadcn-import-csv
- `validateRow` async per row before commit
- `preCommitCallback` for column transform
- Skip vs overwrite on duplicate detection
- `createMany` batch API to avoid browser freeze

### Script Option D (personal copy) — design pattern
- Master script: `Script` (org/campaign level, admin-owned)
- Agent copy: `ScriptAgentCopy` (userId + campaignId + scriptId, body text, updatedAt)
- On agent desktop load: resolve `copy ?? master`
- Save during call → PATCH agent copy only
- Supervisor can reset copy to master or publish master update with optional "push to agents"

---

## Repos explicitly NOT in scope (unless you ask)

| Repo | Reason to defer |
|------|-----------------|
| Exodus AI Dialer | AI voice bots — Category B |
| OpenTeleCRM WhatsApp | New channel — Category B |
| Parmar / Vapi | AI qualification — Category B |
| ERPNext modules | ERP scope creep |
| FreePBX full fork | PBX product, not CRM |

---

## License reminder

| License | Repos | AtlasCall action |
|---------|-------|------------------|
| MIT / Apache | Twenty, Atomic CRM, React Admin, Open Cold Dialer (check), ForgeStack | Safe to study patterns |
| GPL / AGPL | VICIdial, GOautodial, OMniLeads, ICTDialer | **Workflow only** — no code copy |
| Mixed | CallCenter CRM, DialerJazz | Read license per repo before any reuse |

---

## Next document

Full missing-feature backlog: [`MISSING_FEATURES_BACKLOG.md`](./MISSING_FEATURES_BACKLOG.md)
