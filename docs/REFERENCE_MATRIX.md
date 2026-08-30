# AtlasCall — GitHub Reference Matrix & Gap Analysis

**Created:** 2026-08-31  
**Source command:** [`GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md`](./GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md)  
**Status:** Research phase only — **no implementation started** per user request  
**Live app:** https://web-five-rho-47.vercel.app/

---

## Your decisions (locked for next phase)

| Topic | Your answer | Implication |
|-------|-------------|-------------|
| **First deliverable** | GitHub research + reference matrix | This document |
| **Support** | **Both** — public landing + in-app tenant → platform admin | Keep `#support` on marketing site; `/app/support` = tenant messages to platform super admin |
| **Scripts (agents)** | **Option D** — personal script copy per agent/campaign; see during calls, edit own copy only |
| **Telephony** | You will **buy VoIP** later | Keep honest demo/simulation until carrier credentials exist; architecture must accept adapter (Twilio/Telnyx/OVH/etc.) without rewrite |

---

## A. GitHub repositories researched

| # | Repository | URL | What we studied | What AtlasCall should learn |
|---|------------|-----|-----------------|---------------------------|
| 1 | **OMniLeads (ominicontacto)** | https://github.com/alejandrozf/ominicontacto | Agent/supervisor/admin consoles, campaigns (preview/manual/predictive via API), WebRTC, dispositions, recordings, reports, role profiles | **Workflow:** campaign → agent → disposition → callback. Separate agent vs supervisor vs admin surfaces. Do not copy GPL stack or dated Django/Vue patterns wholesale. |
| 2 | **GOautodial v4** | https://github.com/goautodial/v4.0 | Omni-channel contact center, admin, campaigns, lead upload, scripts, reports | **Workflow:** lead lists tied to campaigns, admin-heavy configuration. Use for import/campaign logic reference, not UI. |
| 3 | **VICIdial** | https://github.com/inktel/Vicidial | Campaign setup, lead lists, dial modes, dispositions, callbacks, scripts, permissions | **Business rules** gold standard for outbound. **Never** copy UI density or terminology exposed to agents. |
| 4 | **OpDesk** | https://github.com/Ibrahimgamal99/OpDesk | Modern Asterisk operator panel, real-time monitoring, WebRTC, KPIs, role-based views | **Modern UX** target for supervisor/live views and agent call state. Small but relevant for “modern FOP2”. |
| 5 | **Issabel Call Center** | https://github.com/IssabelFoundation/callcenter | Queues, campaigns, admin | Telephony-side campaign config; secondary reference. |
| 6 | **Wazo / wazo-ui** | https://github.com/wazo-platform/wazo-ui | Telephony admin, users, permissions, service separation | How to organize **Numbers / telephony settings** without becoming FreePBX. |
| 7 | **FreePBX** | https://github.com/freepbx | Module-based telephony admin | **Information architecture** for complex settings — not product scope expansion. |
| 8 | **Kazoo** | https://github.com/2600hz/kazoo | Telecom APIs, distributed services | Backend telephony architecture patterns for future VoIP purchase. |
| 9 | **Twenty** | https://github.com/twentyhq/twenty | Modern CRM UX: records, filters, tables, settings, permissions | **Primary visual UX reference** for leads, navigation, empty states, responsive admin. |
| 10 | **EspoCRM** | https://github.com/espocrm/espocrm | Leads, campaigns, activities, roles, i18n | CRM + campaign linkage patterns. |
| 11 | **SuiteCRM** | https://github.com/SuiteCRM/SuiteCRM-Core | Enterprise CRM nav, reports, roles | Enterprise nav patterns — avoid bloat. |
| 12 | **Atomic CRM** | https://github.com/marmelab/atomic-crm | Clean contacts/deals, import/export, simple nav | **Anti-complexity** reference — keep screens focused. |
| 13 | **Frappe CRM** | https://github.com/frappe/crm | Leads, deals, clean UI | Sales pipeline simplicity. |
| 14 | **ERPNext** | https://github.com/frappe/erpnext | Admin/settings organization only | Settings hierarchy ideas only — no ERP features. |
| 15 | **Chatwoot** | https://github.com/chatwoot/chatwoot | Inbox, assignments, unread, notifications, team UX | **Support inbox UX** for tenant → platform admin messaging. |
| 16 | **Zammad** | https://github.com/zammad/zammad | Tickets, roles, notifications | Secondary support/ticket patterns. |
| 17 | **Appsmith** | https://github.com/appsmithorg/appsmith | Data-heavy admin, tables, CRUD | Internal admin table patterns. |
| 18 | **React Admin** | https://github.com/marmelab/react-admin | CRUD layouts, filters, RBAC admin | List/detail/edit patterns for Users, Leads admin. |
| 19 | **Refine** | https://github.com/refinedev/refine | Auth, access control, admin shell | Admin shell + permission hooks patterns. |

**Design synthesis (from command §5–6):**

- **Call-center logic** ← OMniLeads / VICIdial / GOautodial  
- **Modern UX** ← OpDesk / Twenty / Atomic CRM / React Admin  
- **Support UX** ← Chatwoot / Zammad  
- **Telephony admin** ← Wazo / FreePBX (organized, not scope creep)

---

## B. AtlasCall current state (2026-08-31)

| Layer | Reality |
|-------|---------|
| **Monorepo** | `apps/web` (Next.js 15), `apps/api` (NestJS), `packages/rbac`, Prisma/Postgres |
| **Auth** | Real JWT, bcrypt, registration approval for tenants, platform console API |
| **Demo vs live** | Many UI modules still use `DEMO_*` seed data; demo role switcher vs real login |
| **Real API** | Auth, users, leads (+ CSV import job), scripts, numbers, integrations, support (in-memory), platform admin |
| **Missing API** | Campaigns, callbacks controllers; real telephony dial |
| **i18n** | en/fr/sq — substantial coverage; campaigns/reports still have EN leaks |
| **RBAC** | Package + proxy checks; gaps on some API controllers (PermissionsGuard not everywhere) |
| **Telephony** | Mock/simulated — **not production** until VoIP purchased |

---

## C. Module reference matrix

Legend: **Confidence** = High / Medium / Low | **Action** = Fix (A) / Rebuild (B) / Ask (?) / Defer

| Module | AtlasCall today | Ref 1 | Ref 2 | Ref 3 | What refs do better | Necessary? | Confidence | Action |
|--------|-----------------|-------|-------|-------|---------------------|------------|------------|--------|
| **Dashboard** | Demo metrics, minimal | Twenty | React Admin | GOautodial | Role-specific home, KPI cards, quick actions | Medium | Medium | **A** — clarify role-based widgets; no ERP dashboard |
| **Agent** | Rewritten workspace, script panel, demo calls | OMniLeads | OpDesk | VICIdial | Single-screen: lead + phone + script + disposition + next | **Yes** | High | **B** partial — wire real telephony when VoIP ready; keep UX |
| **Supervisor** | Same nav as admin in places; live page demo | OMniLeads | OpDesk | Chatwoot | Dedicated supervision: live calls, agent status, team KPIs | Medium | Medium | **?** — define supervisor-only pages vs admin |
| **Admin (tenant)** | Scattered modules, improved nav groups | Twenty | GOautodial | React Admin | Grouped nav: Calling / Data / Team / Telephony | **Yes** | High | **A** — continue nav hierarchy (already started) |
| **Platform admin** | Real `/platform` tabs (approvals, clients, users, profile) | React Admin | Refine | Chatwoot | Tenant provisioning, user admin, audit | **Yes** | High | **A** — deploy migration; extend audit log UI later |
| **Autodialer** | Simulated queue, ModuleInfo, i18n help | VICIdial | GOautodial | OMniLeads | State machine: ready→dialing→connected→wrap-up→next | **Yes** | High | **B** — needs real dialer engine + campaign API; honest demo banner until then |
| **Callbacks** | Demo state, partial i18n, some actions work | VICIdial | OMniLeads | Atomic CRM | Full lifecycle + API + reminders | **Yes** | High | **B** — backend module + wire UI |
| **Leads** | CSV wizard; live API in real mode | GOautodial | Twenty | EspoCRM | Saved filters, timeline, bulk actions, XLSX optional | **Yes** | High | **A/B** — fix EN leaks; extend import validation; defer merge/custom fields |
| **Campaigns** | Large demo wizard, much hardcoded EN | VICIdial | GOautodial | OMniLeads | Campaign states, script/number linkage, activation rules | **Yes** | High | **B** — needs API + simplify wizard + full i18n |
| **Scripts** | Admin page + agent ScriptaPanel | VICIdial | GOautodial | Atomic CRM | Script beside call; agent sees while talking | **Yes** | High | **A/B** — agent inline script per your decision; confirm edit scope |
| **Sales** | Demo pipeline | Frappe CRM | Atomic CRM | EspoCRM | Simple deals board | Low | Medium | **Defer** — unless core to your sales workflow |
| **Reports** | Demo cards, hardcoded EN | GOautodial | SuiteCRM | Twenty | Real metrics from calls/leads | Medium | Medium | **B** — after calls/campaigns API exists |
| **Recordings** | Demo archive UI | OMniLeads | OpDesk | VICIdial | Play/download with retention + RBAC | Medium | Medium | **B** — needs storage + API |
| **Numbers** | Real catalog/assign API | Wazo | FreePBX | GOautodial | Order, assign to campaign, provider status | **Yes** | High | **A** — already strong; link to campaigns when built |
| **Billing** | Demo/subscription scaffold | — | Stripe patterns | SPEC | Entitlements gate calling | **Yes** | Medium | **?** — Stripe live vs manual for now |
| **Compliance** | Demo DNC UI | VICIdial | SPEC FR | — | Pre-dial suppression enforcement | **Yes** | High | **B** — wire API + block dialer when listed |
| **Support** | In-app chat demo; platform redirect | Chatwoot | Zammad | — | Inbox, unread, assign, platform admin view | **Yes** | High | **B** — both landing + tenant→platform per your decision |
| **Users** | List/create API; edit partially wired | React Admin | GOautodial | Twenty | Full CRUD, invite, deactivate, reset password | **Yes** | High | **A** — wire tenant user edit/deactivate |
| **Notifications** | Toast only; no center | Chatwoot | OMniLeads | GOautodial | Unread count, mark read, callback reminders | **Yes** | High | **B** — real notification store + optional websocket |
| **Settings** | Link hub only | Twenty | Wazo | React Admin | Profile, password, org preferences | **Yes** | High | **A** — profile/password (platform has it; tenant settings needs same) |
| **Navigation** | Grouped sidebar (recent) | Twenty | React Admin | GOautodial | Clear hierarchy by job role | **Yes** | High | **A** — refine per role (agent minimal) |
| **Language (i18n)** | en/fr/sq, tests pass | Twenty | EspoCRM | SuiteCRM | Complete coverage, no key leaks | **Yes** | High | **A** — campaigns, reports, sales pass |

---

## D. Priority rebuild order (recommended — confirm with you)

When you approve implementation, suggested order:

1. **Category A sweep** — campaigns/reports i18n, tenant user edit wiring, settings profile/password, compliance console.log fixes  
2. **Callbacks API + UI** — unlocks agent workflow + notifications  
3. **Campaigns API + simplified UI** — unlocks autodialer truth  
4. **Support (Chatwoot-style)** — landing + tenant inbox → platform admin  
5. **Agent script panel** — your requirement: script visible while talking  
6. **Autodialer engine** — after campaigns + compliance + **VoIP credentials**  
7. **Notifications center** — after callbacks/campaigns events exist  
8. **Reports/recordings** — after real call data  

---

## E. Category B — still need your answer (before rebuild)

### 1. Agent script editing (follow-up to your answer)

You want agents to **see the script while talking**. Please confirm edit scope:

| Option | Meaning |
|--------|---------|
| **A** | View only — script updates only by admin/supervisor |
| **B** | View + **personal call notes** (not changing shared script) |
| **C** | View + **edit shared script live** (changes affect all agents) |
| **D** | View + **personal script copy** per agent/campaign |

### 2. Supervisor powers

Should supervisors be able to:
- Listen/whisper on live calls? (requires telephony)
- Edit campaigns or only monitor?
- Reset agent passwords?

### 3. Billing gate

Must payment be active before **any** outbound dial, or configure-first/pay-later?

### 4. VoIP provider (when you buy)

Which type are you leaning toward? (Affects adapter priority)
- Cloud API (Twilio, Telnyx, OVH Telecom API)
- SIP trunk to Asterisk/FreePBX
- Hosted PBX (Wazo/Issabel)

---

## F. What we will NOT do (per command)

- Rebuild from scratch  
- Copy VICIdial UI or GPL code  
- Add SMS/WhatsApp/AI/predictive dial without your explicit yes  
- Claim telephony works before VoIP is connected and tested  
- Implement Category B items without your answer  

---

## G. Next step (waiting on you)

After you review this matrix:

1. Confirm **rebuild priority order** (section D) or reorder  
2. Answer **script edit scope** (section E.1)  
3. Say **“start implementation on X”** for the first module  

No code changes will be made until you explicitly approve the next module.
