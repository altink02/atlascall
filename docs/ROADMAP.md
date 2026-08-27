# Implementation Roadmap

**Product:** AtlasCall  
**Baseline:** SPEC.md / PDF phases, adjusted per `docs/DECISIONS.md`

---

## Phase status legend

- `[ ]` not started  
- `[~]` in progress  
- `[x]` complete (impl + tests + build + docs)

---

## Phase 0 — Research `[~]`

- [x] Read full specification
- [x] Inspect repository (empty greenfield)
- [x] Research Asterisk, VICIdial, FreePBX, EspoCRM, SIP.js/JsSIP, queues, FR law
- [x] `docs/RESEARCH.md`
- [x] `docs/DEPENDENCY_DECISIONS.md`
- [x] `docs/ARCHITECTURE.md`
- [x] `docs/DECISIONS.md`
- [ ] Foundation scaffold + doctor + first tests + GitHub publish

## Phase 1 — Architecture `[x]` (docs)

Architecture documented; refine as code lands.

## Phase 2 — Repository + tooling

Monorepo, lint, format, CI skeleton, env schema, doctor CLI.

## Phase 3 — Database + migrations

Prisma schema core: orgs/settings, users, roles, audit skeleton.

## Phase 4 — Authentication + RBAC

Sessions, Argon2id, permissions matrix tests.

## Phase 5 — Admin shell

App shell, nav, i18n FR/EN, empty states.

## Phase 6 — Agents + teams

CRUD, presence model.

## Phase 7 — Leads + import/export

CSV pipeline via BullMQ, duplicates, suppression check on import.

## Phase 8 — Campaigns

Wizard, states, activation gates, emergency stop.

## Phase 9 — Telephony adapters

`TelephonyProvider`, Mock, health checks.

## Phase 10 — Asterisk integration

ARI provider, sandbox dialing (compliance gate wired).

## Phase 11 — Agent desktop

Workspace UX, dispositions.

## Phase 12 — WebRTC / SIP.js

Browser phone, connection states.

## Phase 13 — Callbacks

Scheduler + due views.

## Phase 14 — CRM adapters

Built-in pipeline polish + Espo/generic adapters.

## Phase 15 — Sales + commissions

## Phase 16 — Reports + scheduler

## Phase 17 — Compliance engine (full FR)

Consent evidence, hours, profiles, docs/COMPLIANCE_FRANCE.md depth.

## Phase 18 — Recordings

AuthZ, retention, cleanup.

## Phase 19 — Diagnostics

Doctor UI, health matrix.

## Phase 20 — Backups

Backup/restore verification.

## Phase 21 — Security hardening

## Phase 22 — Automated testing expansion

## Phase 23 — Load tests (honest numbers)

## Phase 24 — Docker production deploy

## Phase 25 — Acceptance tests

## Phase 26 — Documentation handoff

---

## Immediate next steps

1. Finish GitHub authentication (private `atlascall` repo).
2. Scaffold pnpm monorepo with `doctor` + health + first Vitest suite.
3. Commit Phase 0/2 foundation when green.
4. Proceed Phase 3 schema.
