# Dependency Decisions

**Product:** AtlasCall  
**Date:** 2026-08-27

For each choice: why chosen, why alternatives rejected, license, and SaaS implications.

---

## Chosen stack (summary)

| Layer | Choice | License |
| --- | --- | --- |
| Web UI | Next.js 15 + React 19 + TypeScript + Tailwind + shadcn/ui | MIT |
| API | NestJS 11 + Fastify adapter | MIT |
| Workers | NestJS worker process + BullMQ | MIT |
| DB | PostgreSQL 17 | PostgreSQL License |
| ORM | Prisma | Apache-2.0 |
| Cache/Queue | Redis 7.4+ (or 8.x) + BullMQ 6 | BSD / MIT |
| Auth crypto | argon2 (Argon2id) | MIT / dual |
| 2FA | otplib / @otplib | MIT |
| Validation | Zod (+ Nest pipes where useful) | MIT |
| Telephony media | Asterisk 22/23 (separate) | GPLv2 |
| Browser phone | SIP.js | MIT |
| Reverse proxy | Caddy 2 | Apache-2.0 |
| E2E | Playwright | Apache-2.0 |
| Unit | Vitest | MIT |
| Monorepo | pnpm + Turborepo | MIT |

AtlasCall application code will use a **commercial-friendly license** (default MIT for open modules; proprietary option for hosted SaaS distribution). Copyleft engines stay **process-isolated**.

---

## WHY WE CHOSE IT

### Next.js + React + TypeScript + Tailwind + shadcn/ui

- Matches PDF baseline; strong ecosystem; App Router suitable for admin + agent UIs.
- shadcn/ui = copy-in components (no heavy UI vendor lock-in).
- i18n (FR/EN) well supported.

### NestJS + Fastify adapter (not Next.js API routes only)

- Clear module boundaries for auth, leads, campaigns, compliance, telephony.
- DI makes `TelephonyProvider` and compliance services testable.
- Fastify adapter for better throughput than Express adapter.
- OpenAPI generation aligns with PDF API contract testing.

**Rejected:** Next.js-only API for the whole backend — harder to isolate workers, long-lived WebSockets to ARI, and background jobs at scale.

### PostgreSQL 17

- Relational integrity for leads, consent, suppression, audit, campaigns.
- JSONB for custom lead fields without abandoning SQL.

### Prisma

- Migration discipline; typed client; good Nest integration.
- **Rejected Drizzle for v1** only for speed-to-market; revisit if raw SQL ergonomics become limiting.

### Redis + BullMQ

- Imports, webhooks, reports, retention, CRM sync, retries, DLQ patterns.
- BullMQ 6 actively maintained; pin versions; install `ioredis` explicitly.

### Asterisk (ARI-first)

- Industry standard media path; WebRTC support; recordings.
- AtlasCall owns campaign/queue/compliance; Asterisk owns SIP/RTP.

### SIP.js

- TypeScript-native; MIT; contact-center friendly session model.
- **Rejected JsSIP** as primary (still MIT; keep as fallback research note).

### Caddy

- Automatic HTTPS for small self-hosted installs (PDF VPS story).
- Nginx documented as alternative for enterprises that standardize on it.

### MockTelephonyProvider (mandatory)

- CI and demos without a carrier.
- Same interface as Asterisk/VICIdial providers.

---

## WHY WE DID NOT CHOOSE IT (as core)

| Dependency | Reason |
| --- | --- |
| **VICIdial as required core** | AGPLv2; poor official Docker story; dated UX; SaaS risk. Keep as **optional provider**. |
| **FreePBX** | Not an outbound dialer. |
| **Wazo as dialer** | Modern PBX APIs, weak outbound predictive/campaign product fit. |
| **EspoCRM embedded** | AGPLv3; future SaaS conflict. Use optional REST adapter. |
| **GoAutoDial** | Stalled CE; not a strategic base. |
| **Kamailio/OpenSIPS day one** | Unnecessary for ~5 agents; add at scale. |
| **MongoDB as primary store** | Weaker relational guarantees for compliance/audit. |
| **RabbitMQ day one** | Redis+BullMQ enough initially; one less moving part. |
| **GraphQL day one** | REST+OpenAPI clearer for integrations and RBAC testing. |
| **Caller-ID spoofing libs / fraud tooling** | Explicitly forbidden. |

---

## Telephony provider strategy

```
TelephonyProvider (interface)
├── MockTelephonyProvider      # tests, demo, CI
├── AsteriskAriProvider        # default production path
└── ViciDialProvider           # optional predictive / legacy fleets
```

Dial modes:

| Mode | Implementation owner |
| --- | --- |
| Manual | AtlasCall + Asterisk ARI |
| Preview | AtlasCall + Asterisk ARI |
| Progressive | AtlasCall + Asterisk ARI |
| Predictive | Prefer VICIdial provider when enabled; feature-flagged |

---

## Pinning & supply chain

- pnpm lockfile committed.
- Docker images pinned by digest where practical in production compose.
- `npm audit` / `pnpm audit` in CI; no blind major upgrades.
- No `curl | bash` installers from unknown sources.

---

## Licensing matrix (SaaS-relevant)

| Component | Can we sell hosted AtlasCall? |
| --- | --- |
| Our Nest/Next code | Yes (MIT or proprietary) |
| Asterisk process next door | Yes if not creating a combined GPL derivative of our app; keep process boundary |
| VICIdial unmodified + API | Possible for customer self-host; careful for multi-tenant SaaS — legal review |
| EspoCRM unmodified + API | Same as above |
| SIP.js / BullMQ / Prisma | Yes |

**Decision:** Build AtlasCall so the **commercial hosted offering does not require VICIdial or EspoCRM**. Those remain self-host integration options.
