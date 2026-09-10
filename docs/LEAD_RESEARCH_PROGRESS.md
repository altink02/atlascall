# Lead Research — Progress

**Last updated:** 2026-09-07

## Phase status

| Phase | Status |
|-------|--------|
| Gap audit | Done — `docs/LEAD_RESEARCH_GAP_AUDIT.md` |
| P0 core | Done (local app scaffold + API + UI + tests) |
| Discovery + foundAt | Done (open-data search, newest-first, Found column) |
| P1 | Not started |
| P2 | Not started |

## P0 delivered

- [x] Separate `lead-research/` app (SQLite, not call-center)
- [x] Spreadsheet leads table + filters
- [x] Detail / review panel + keyboard A/R/M/D/N
- [x] CSV import preview + mapping + commit (dedupe by phone)
- [x] Phone FR E.164 + prefix metadata (research only)
- [x] Postal → department / region geography
- [x] Homeowner / residence / consent enums (default UNKNOWN)
- [x] Qualification vs contactability
- [x] Soft scoring + hard consent blocker
- [x] Approve/reject gated export readiness
- [x] Call-center CSV export + export audit batch
- [x] Saved views (basic)
- [x] Dashboard counters
- [x] EnrichmentProvider stub
- [x] Docs + Vitest unit tests
- [x] `foundAt` / `lastSeenAt` + **Newest found first** sort
- [x] Lawful discovery: `POST /api/discover` (Recherche d'entreprises + BAN)
- [x] Prefer newest companies (`date_creation`) + optional EI filter
- [x] Deep multi-query discovery (35+ residential presets, pagination, EI / person-like)
- [x] Call queue = valid phone + never exported; import/export require phone
- [x] Tests expanded (17 passed)

## Remaining (P1+)

- XLSX import/export polish
- Service zone manager
- Full research jobs UI / multi-page crawl
- Source-quality dashboard charts
- Licensed enrichment adapters (with stop rules)
- Call-center feedback import
- Virtualized table for 100k+ rows
- Local auth lock (optional PIN)

## Tests run

```text
cd lead-research
npm test
npm run typecheck
```

DB engine: Node built-in `node:sqlite` (Windows-friendly; no Visual Studio / better-sqlite3).

**Run:** `cd lead-research && npm run dev:all` → UI `http://localhost:5177` · API `http://localhost:4177`
