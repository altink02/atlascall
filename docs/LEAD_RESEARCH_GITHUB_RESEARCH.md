# Lead Research — GitHub / Open-Data Research Notes

**Date:** 2026-09-07 (updated)  
**Purpose:** Patterns for discovery + enrichment — **not** copy-paste of scrapers for personal B2C phones.

## Systems reviewed (ideas only)

| Project | Pattern we adopt | What we do NOT copy |
|---------|------------------|---------------------|
| [openenrich/openenrich](https://github.com/openenrich/openenrich) | BYOK waterfall, stop-on-first-hit, CSV, provenance | Guessing phones via LLM scrape |
| [kkrlstrm/gtm-pipeline](https://github.com/kkrlstrm/gtm-pipeline) | discover → enrich → score → **gated spend** + review | Blind paid phone waterfall |
| [Astoriel/LeadGenius](https://github.com/Astoriel/LeadGenius) | Ingest → waterfall → **YAML scoring** → route | Auto CRM write without review |
| [ericosiu lead-dossier](https://github.com/ericosiu/ai-marketing-skills/tree/main/lead-dossier) | Cascade enrich + dedupe + pipeline scripts | Unlicensed personal harvest |
| [siddartha19/OpenSales](https://github.com/siddartha19/OpenSales) | ICP → shortlist → **human approve** before send | Auto-send outreach |
| [Big-Immersive/signal](https://github.com/Big-Immersive/signal) | Signals + self-hosted workspace | Treating signals as dial permission |
| [Arti-0/french-open-data](https://github.com/Arti-0/french-open-data) | Typed FR clients, rate limit, **privacy masking** | Ignoring diffusion restrictions |
| [otomata-tech/france-opendata](https://github.com/otomata-tech/france-opendata) | Entreprises + **BODACC** + **DVF** + Sirene | Inventing mobiles from property data |
| [BraaMohammed/bricks](https://github.com/BraaMohammed/bricks) | Local spreadsheet UX ideas | Puppeteer personal-phone scraping |
| [fullstackgtm/core](https://github.com/fullstackgtm/core) | Snapshot → checks → approval → apply | Autonomous CRM writeback |

## Highest-value next builds for *this* app

1. **Licensed enrichment waterfall** (OpenEnrich / LeadGenius) — partner APIs only, stop rules, per-field provenance.
2. **Rules-as-code scoring** — YAML or UI for zone + evidence + consent + freshness.
3. **FR signal pack** — BODACC (new/sold businesses) + DVF (property transaction signals) as *research extras*, never as phone/homeowner truth.
4. **Async jobs + checkpoints** — deep discover → review → optional enrich → call queue.
5. **Keep Call mode** — phoneless rows stay in Research mode only.

## How to search (lawful FR playbook)

1. Query angles + department / zone filters.  
2. Active only (`etat_administratif=A`); prefer newest `date_creation`.  
3. Stamp `foundAt` / `lastSeenAt`; sort by zone for dial planning.  
4. Phones only via form / licensed partner / contracted enricher.  
5. Export only with valid phone (+ consent rules for dialing).

**Hard rule:** Public company/address/DVF data ≠ telephone prospecting permission.
