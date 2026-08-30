# AtlasCall — GitHub Code Adoption Map (module-by-module)

**Created:** 2026-08-31 (expanded pass)  
**Purpose:** Answer *“where are the GitHub features?”* and *“which files can we copy with small changes?”*  
**Parent docs:** [`GITHUB_REFERENCES_EXTENDED.md`](./GITHUB_REFERENCES_EXTENDED.md) · [`REFERENCE_MATRIX.md`](./REFERENCE_MATRIX.md) · [`MISSING_FEATURES_BACKLOG.md`](./MISSING_FEATURES_BACKLOG.md)

---

## Why it felt like “fewer features”

The first research pass (19 + 11 repos) did **workflow-level** comparison:

- What VICIdial / GOautodial / Twenty do better
- ~145 missing features in a backlog
- **No file paths**, **no “copy this component”**, **no side-by-side with your `apps/web` / `apps/api` files**

You asked for: **same modules as AtlasCall → find repos with better code → adapt minimally**.

That second step was **not done yet**. This document starts it.

---

## Where everything lives today

| Document | What it contains | Good for |
|----------|------------------|----------|
| [`GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md`](./GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md) | Full audit rules + original 19 repos | Process / decisions |
| [`GITHUB_REFERENCES_EXTENDED.md`](./GITHUB_REFERENCES_EXTENDED.md) | 30+ repos by tier, patterns to adopt | Picking reference projects |
| [`REFERENCE_MATRIX.md`](./REFERENCE_MATRIX.md) | Module × repo × action (Fix/Rebuild/Defer) | Priority planning |
| [`MISSING_FEATURES_BACKLOG.md`](./MISSING_FEATURES_BACKLOG.md) | ~145 features with status | Gap tracking |
| [`MODULES/`](./MODULES/) | Your 19 module specs | What *you* already defined |
| **This file** | Repo **file paths** → AtlasCall **target paths** | Copy/adapt implementation |

---

## Best repos for “copy with small changes” (same stack / same modules)

Ranked for **NestJS + Next.js + Postgres + JWT + dialer modules**:

| Rank | Repo | Stack match | Modules covered | License (verify before copy) |
|------|------|-------------|-----------------|------------------------------|
| 1 | [OpenTeleCRM](https://github.com/iamsrishanth/OpenTeleCRM) | NestJS monorepo + Next.js `apps/web` | Leads, dialer, callbacks, recordings, reports, auth | Check repo LICENSE |
| 2 | [CallCenter CRM](https://github.com/ChorshanbiyevElbek/callcenter-crm) | NestJS + Next.js 14 + Postgres + AMI | Calls, recordings, users, auth, webhooks | Check repo LICENSE |
| 3 | [Open Cold Dialer](https://github.com/6t9xstar/Open-Cold-Dialer) | React + Express (not Nest) but **same product shape** | Agent softphone, campaigns, leads CSV, scripts, call logs | MIT-friendly (verify) |
| 4 | [PolicyJar](https://github.com/coydevs/policyjar) | Next.js + Telnyx WebRTC + multi-tenant | Browser softphone, CRM, billing hooks | Apache-2.0 |
| 5 | [SalesWarehousePlatform](https://github.com/NexaForgeDev/SalesWarehousePlatform) | NestJS + Next.js + RBAC + compliance | Disposition, live transcript, compliance alerts | Check repo LICENSE |
| 6 | [Callytics](https://github.com/VasuInukollu/callytics) | NestJS + React + campaigns + live dashboard | Campaigns CSV, live ops, recordings | Check repo LICENSE |
| 7 | [Capellia / LiveKit Call Center](https://codeberg.org/gofonia/livekitcallcenter) | FastAPI + Redis hopper | Dial modes, DNC, dispositions, pause codes | Workflow only if GPL |

**Workflow-only (do NOT copy code):** VICIdial, GOautodial, OMniLeads, ICTDialer (GPL/AGPL).

**UX-only (copy layout ideas, not backend):** Twenty, Atomic CRM, React Admin, Chatwoot.

---

## Module map — your route → best source files → AtlasCall target

Legend: **Effort** = S (small adapt) · M (medium) · L (rewrite to Nest/Prisma) · **Status** = built in recent sessions vs still missing

### 01 Dashboard (`/app`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| OpenTeleCRM | `services/api/src/dashboard/dashboard.controller.ts` | `apps/api/src/reports/` or new dashboard module | M | Demo KPIs only |
| Open Cold Dialer | `frontend/src/pages/DashboardPage.tsx` | `apps/web/src/app/app/app-client.tsx` | S | Needs live widgets |

### 02 Agent Desktop (`/app/agent`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| **Open Cold Dialer** | `frontend/src/components/softphone/Softphone.tsx`, `frontend/src/sip/config.ts` | `packages/telephony` + agent call controls | M | Simulated until VoIP keys |
| Open Cold Dialer | `frontend/src/components/scripts/CallScriptViewer.tsx` | `apps/web/src/components/scripta/scripta-panel.tsx` | S | Option D wired |
| OpenTeleCRM | `apps/web/src/app/dialer/page.tsx`, `services/api/src/telephony/dialer.controller.ts` | `apps/web/src/app/app/agent/agent-client.tsx`, `apps/api/src/dialer/` | M | Partial live dial |
| OpDesk | Real-time agent state (WebSocket) | `apps/api/src/live/` + WS gateway | L | Polling only |

### 03 Autodialer (`/app/autodialer`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| OpenTeleCRM | `services/api/src/telephony/dialer.controller.ts`, Bruno `telephony/83-dialer-next.bru`, `84-dialer-disposition.bru` | `apps/api/src/dialer/dialer.service.ts` | M | Engine exists, mock telephony |
| Capellia | Redis hopper + dial methods enum | `apps/api/src/dialer/` + Redis (future) | L | DB hopper only |
| DialerJazz | Power-dial UI + Socket.io stats | `apps/web/src/app/app/autodialer/autodialer-client.tsx` | M | Partial |

### 04 Leads (`/app/leads`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| Open Cold Dialer | `frontend/src/components/leads/CsvImport.tsx`, `backend/src/routes/leads.ts` | `apps/web/src/app/app/leads/leads-client.tsx`, `apps/api/src/leads/` | S | Live import exists |
| OpenTeleCRM | `services/api/src/sync/leads.controller.ts`, `apps/web/src/app/leads/[id]/page.tsx` | Lead detail drawer + timeline | M | **Missing** detail drawer |
| shadcn-import-csv | [tsutsu3/shadcn-admin-kit-import-csv](https://github.com/tsutsu3/shadcn-admin-kit-import-csv) | Import wizard UX (column map, skip/overwrite) | S | Partial |
| Twenty | Record table + filters UX | Leads table density, saved views | S | Missing saved views |

### 05 Campaigns (`/app/campaigns`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| Open Cold Dialer | `frontend/src/components/campaigns/CampaignForm.tsx`, `backend/src/routes/campaigns.ts` | `campaigns-client.tsx`, `apps/api/src/campaigns/` | S | API wired; wizard still heavy |
| GOautodial / VICIdial | Campaign state machine docs | `campaigns.service.ts` transitions | M | Partial states |
| Callytics | Outbound campaign + CSV upload | Campaign lead assign flow | M | assign-leads API exists |

### 06 Live Wallboard (`/app/live`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| OpDesk | WebSocket wallboard + KPI components | `apps/web/src/app/app/live/live-client.tsx` | M | 5s polling |
| CallCenter CRM | `backend/src/asterisk/asterisk.gateway.ts` | Real-time call events | L | Not started |
| OpenTeleCRM | Workforce / dashboard contracts | `apps/api/src/live/live.service.ts` | M | Basic wallboard |

### 07 Callbacks (`/app/callbacks`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| **OpenTeleCRM** | `services/api/src/telephony/callbacks.controller.ts`, `services/api/src/telephony/callback-time.ts`, `apps/web/src/app/callbacks/page.tsx` | `apps/api/src/callbacks/`, `callbacks-client.tsx` | S | **Built** — compare for timezone edge cases |
| VICIdial | Callback ownership rules | RBAC on callbacks list | S | Partial |

### 08 Recordings (`/app/recordings`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| **CallCenter CRM** | `backend/src/recordings/recordings.service.ts` (MixMonitor paths) | `apps/api/src/recordings/` | M | List API; **playback stream missing** |
| OpenTeleCRM | `services/api/src/telephony/recordings.controller.ts` (signed URLs) | Recording stream endpoint | M | **Critical gap** |
| OpDesk | CDR browser + inline player | `recordings-client.tsx` audio element | S | `hasAudio` often false |

### 09 Sales (`/app/sales`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| Frappe CRM / Atomic CRM | Deals pipeline UI | `apps/web/src/app/app/sales/sales-client.tsx` | M | **Still demo-only** |
| OpenTeleCRM | Sales actions in sync API | `apps/api/src/` new sales module | L | Schema has `Sale` model |

### 10 Reports (`/app/reports`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| OpenTeleCRM | `services/api/src/workforce/reports.controller.ts` | `apps/api/src/reports/reports.service.ts` | S | Basic summary built |
| GOautodial | Agent/campaign report shapes | Extend reports DTOs | M | Partial |

### 11 Compliance (`/app/compliance`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| Capellia | `/dnc` routes pattern | `apps/api/src/compliance/` | S | DNC list wired |
| Exodus AI Dialer | DNC check before dial | `dialer.service.ts` + `compliance.service.ts` | S | Pre-dial hook exists |
| SalesWarehousePlatform | Compliance rules + violation alerts | Future compliance engine | L | Not started |

### 12 Numbers (`/app/numbers`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| Open Cold Dialer | Multi-SIP provider config | `packages/telephony` | S | Twilio adapter scaffolded |
| Wazo / CallCenter CRM | Trunk + extension assignment | `apps/api/src/numbers/` | M | Catalog API exists |

### 13 Billing (`/app/billing`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| ForgeStack | Stripe checkout + org suspension | `apps/api/src/billing/billing.service.ts` | S | Checkout when key set |
| PolicyJar | Stripe billing routes in Next.js | Web checkout UX | S | Basic button |

### 14 Settings (`/app/settings`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| saas-root / ForgeStack | Profile + password forms | `settings-client.tsx` | S | **Recently wired** |
| Wazo | Telephony settings IA | Settings cards → numbers/compliance | S | Link hub only |

### 15 Users (`/app/users`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| **CallCenter CRM** | `backend/src/users/users.service.ts`, roles guards | `apps/api/src/users/` | S | Edit/deactivate wired |
| React Admin | Invite + bulk user table | Users table UX | S | Optional polish |

### 16 Scripts (`/app/scripts`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| **Open Cold Dialer** | `frontend/src/components/scripts/CallScriptViewer.tsx`, `backend/src/routes/scripts.ts` | `scripta-panel.tsx`, `apps/api/src/scripts/` | S | Master + Option D copy |
| VICIdial | Script sections / objections | Script section schema | S | Partial |

### 17 Integrations (`/app/admin/integrations`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| ForgeStack / OpenTeleCRM webhooks | Webhook signature + secret rotation | `apps/api/src/integrations/` | M | Store exists |
| CallCenter CRM | `backend/src/webhooks/webhooks.controller.ts` | AMI hangup → call update | M | For Asterisk path |

### 18 Platform (`/platform`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| **ForgeStack** | Super admin suspend, impersonation, audit | `apps/api/src/platform/`, `platform-console.tsx` | M | Approvals built; audit UI missing |
| OpenTeleCRM | `services/api/src/audit/audit.service.ts` | Audit log viewer | M | Missing |

### 19 Auth (`/login`, `/signup`)

| Copy from | Source files | AtlasCall target | Effort | Status |
|-----------|--------------|------------------|--------|--------|
| CallCenter CRM | `backend/src/auth/*` (JWT + roles) | `apps/api/src/auth/` | — | Already similar |
| OpenTeleCRM | Registration approval patterns | Platform approvals | — | Built |

---

## Features still NOT covered by any single “clone” repo

These exist in **VICIdial / GOautodial** but no modern Nest+Next repo has them complete:

- Predictive dial ratio engine
- Full France Bloctel integration
- Spy / whisper / barge (needs live telephony)
- Sales pipeline (most dialer repos skip CRM deals)
- Platform impersonation + full audit UI

For those, workflow comes from VICIdial docs; **UI/code** must be yours or adapted from multiple repos.

---

## Recommended adoption order (minimal-change copies)

When you say **“adopt from GitHub”**, do it in this order — each step is **read reference → port logic → keep AtlasCall types/Prisma/RBAC**:

1. **Open Cold Dialer** → `Softphone.tsx` + `CsvImport.tsx` + `CallScriptViewer.tsx` (agent + leads + scripts)
2. **OpenTeleCRM** → `dialer.controller.ts` + `callbacks.controller.ts` + `recordings.controller.ts` (telephony API shapes)
3. **CallCenter CRM** → `asterisk.service.ts` + `recordings.service.ts` (when you pick SIP/Asterisk)
4. **shadcn-import-csv** → leads import wizard UX
5. **Chatwoot** → support inbox UI patterns (not backend)
6. **ForgeStack** → platform audit + impersonation

---

## What to do next (your call)

| Option | Action |
|--------|--------|
| **A** | Pick one module (e.g. Agent softphone) — I port Open Cold Dialer `Softphone.tsx` into AtlasCall with Telnyx/Twilio adapter |
| **B** | Pick OpenTeleCRM callbacks/dialer — diff against our `apps/api/src/dialer` and merge missing behaviors |
| **C** | Expand this map with **line-by-line diffs** for one module at a time |
| **D** | Continue wiring only (no GitHub ports) until VoIP keys arrive |

**Default recommendation:** **A + B for Agent + Recordings playback** — highest impact, smallest copy surface.

---

## Index update

Add to [`MASTER_PROMPT.md`](./MASTER_PROMPT.md) section F:

- [`GITHUB_CODE_ADOPTION_MAP.md`](./GITHUB_CODE_ADOPTION_MAP.md) — **file-level copy/adapt map**
