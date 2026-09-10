# Lead Research Tool — Gap Audit

**Date:** 2026-09-07  
**Scope:** Private French homeowner lead research / qualification workstation  
**Rule:** Separate from ChezRelais AK call-center. No production dialer wiring.

---

## 1. Repository architecture found

| Layer | Finding |
|-------|---------|
| Repo | `SuperProject` = **AtlasCall / ChezRelais AK** outbound call-center monorepo |
| Workspace | pnpm (`apps/*`, `packages/*`) |
| Web | Next.js 16 — `apps/web` |
| API | NestJS 11 + Fastify — `apps/api` |
| DB | PostgreSQL + Prisma — `apps/api/prisma` |
| Worker | BullMQ scaffold — `apps/worker` |
| Packages | billing, numbers, telephony, compliance, rbac, integrations, types, config |

**Conclusion:** This repository is a **call-center SaaS**, not a lead-research workstation. There is **no** existing homeowner / residence / INSEE / research-queue product.

---

## 2. Existing functionality (call-center only — do not reuse as the tool)

| Area | Exists in call-center? | Usable for research tool? |
|------|------------------------|---------------------------|
| `Lead` Prisma model | Yes — identity, phone, consent basics, tags, score | **No** — missing homeowner, residence, INSEE, provenance depth, contactability vs qualification |
| CSV import | Yes — `csv-import.service.ts` | Pattern only; do not couple |
| Lead list UI | Yes — tenant CRM table | Not spreadsheet research UX |
| Auth / multi-tenant | Yes — JWT, orgs, RBAC | Too heavy for local private tool |
| Dedup by normalized phone | Partial | Pattern only |
| Compliance eligibility | Yes — dial-time gate | Different product; research tool stores evidence, does not dial |
| Scraping / enrichment | **No** | — |
| Homeowner / residence enums | **No** | — |
| Service zones (dept/INSEE) | **No** | — |
| Saved views / Airtable filters | **No** | — |
| Export presets for call-center handoff | **No** | — |
| Research jobs / queue | **No** | — |

---

## 3. Decision: separate local application

| Option | Verdict |
|--------|---------|
| Extend `apps/web` leads module | **Rejected** — would mix research with dialer CRM and risk production coupling |
| New Nest module inside `apps/api` | **Rejected** — same coupling; requires Postgres/tenancy |
| New folder `lead-research/` (standalone, SQLite) | **Chosen** — local-first, private, no call-center business-logic changes |

Path: `lead-research/` at repo root (outside pnpm workspace globs so call-center `pnpm -r` builds are unaffected).

---

## 4. Missing functionality (research tool — all P0–P2)

### P0 — missing (must build)

1. Standalone local app + SQLite storage  
2. Spreadsheet-style leads table (sort, filter, resize, hide, inline edit, multi-select)  
3. CSV/XLSX import wizard (map → validate → dedupe → results)  
4. Lead detail / review panel  
5. Phone E.164 normalization (FR) + prefix metadata (research only)  
6. Geography fields (postal, commune, INSEE, department, region, coords)  
7. Homeowner status enums + evidence fields (never auto-true)  
8. Residence status enums + evidence fields  
9. Source / provenance fields  
10. Consent / authorization metadata (hard blocker for callability)  
11. Qualification vs contactability distinction  
12. Duplicate detection (exact / strong / possible)  
13. Approve / Reject / Needs review + keyboard shortcuts  
14. CSV/XLSX export + Call-Center Import preset + export audit  

### P1 — missing

15. Service zones  
16. Saved views / saved filters  
17. Tags  
18. Configurable scoring  
19. `EnrichmentProvider` interface  
20. Research queue UI  
21. Background jobs UI  
22. Source-quality dashboard  
23. Full audit history  
24. Export presets library  

### P2 — missing

25. Licensed enrichment providers  
26. Partner APIs  
27. Call-center feedback import  
28. Advanced property enrichment  
29. Advanced analytics  

### Explicitly out of scope (do not build)

- CAPTCHA / login bypass, private scraping, paywall defeat  
- Fabricated consent or homeowner status  
- Direct production dialer connection  
- Caller-ID spoofing / cold-call automation  
- Obsolete “01 prefix ⇒ Île-de-France only” geographic rules (post-2023 ARCEP)  

---

## 5. Proposed stack (new app)

| Piece | Choice | Why |
|-------|--------|-----|
| Runtime | Node 22+ | Matches monorepo engines |
| UI | Vite + React + TypeScript | Fast local spreadsheet UX |
| API | Hono (or Express) on localhost | Tiny local server |
| DB | SQLite via Node `node:sqlite` (no native build) | Local-first, private file |
| Table | TanStack Table + virtualization | Sort/filter/virtual scroll |
| Import | papaparse + exceljs | CSV/XLSX |
| Tests | Vitest | Unit tests for normalize / qualify / dedupe |

---

## 6. Call-center export contract (later handoff only)

When exporting to ChezRelais, map research fields → call-center CSV columns:

| Research | Call-center Lead (approx.) |
|----------|----------------------------|
| first_name / last_name | firstName / lastName |
| phone (E.164) | phone |
| address / postal_code / commune | address / city / region |
| department | customFields or notes |
| homeowner_status / residence_status | customFields / tags |
| source / consent_* | source / consent* |
| campaign | campaign assignment at import time |

**No live API link in P0.**

---

## 7. Compliance notes (tool design constraints)

- FR B2C telephone prospecting: prior consent required (from 2026-08-11).  
- Housing energy-savings / renewable offers: additional legal restrictions; requested-info exception is narrow and must be evidenced.  
- Public web data ≠ commercial calling permission (CNIL).  
- Tool must make **missing authorization obvious** and never invent consent/ownership.

---

## 8. Audit verdict

| Question | Answer |
|----------|--------|
| Is this repo already a lead-research tool? | **No** |
| Should we modify call-center for this? | **No** |
| Start location | `lead-research/` + docs under `docs/LEAD_RESEARCH_*.md` |
| Next step | Implement P0 in `lead-research/` |

---

*Gap audit complete before substantial implementation.*
