# Lead Research — Architecture

**App path:** `lead-research/` (standalone; **not** part of ChezRelais call-center runtime)  
**Purpose:** Local private spreadsheet + qualification workstation for French homeowner leads.

## Stack

| Layer | Tech |
|-------|------|
| UI | Vite + React + TypeScript (`src/`) |
| API | Hono on `127.0.0.1:4177` (`server/`) |
| DB | SQLite via Node built-in `node:sqlite` → `lead-research/data/lead-research.db` |
| Import | Papa Parse (CSV) |
| Tests | Vitest |

## Boundaries

- Does **not** call the production dialer.
- Does **not** modify `apps/web` / `apps/api` business logic.
- Output = curated CSV for **manual** import into ChezRelais later.
- Never fabricates homeowner status or consent.

## Run locally

```bash
cd lead-research
npm install
npm run dev:all
```

- UI: http://127.0.0.1:5177  
- API: http://127.0.0.1:4177/api/health  

## Modules

```
server/
  db/           SQLite + Drizzle schema
  lib/          phone, geography, qualify, score, enrichment interface
  index.ts      HTTP API
src/
  App.tsx       Spreadsheet + review + import/export
```

## Enrichment

`EnrichmentProvider` interface in `server/lib/enrichment.ts`.  
P0 ships offline postal→department map only. Licensed providers later.
