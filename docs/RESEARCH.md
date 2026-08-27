# Technology Research

**Product:** AtlasCall  
**Date researched:** 2026-08-27  
**Market:** France (outbound B2B/B2C sales)  
**Sources:** official docs, GitHub, Service-Public.fr, DGCCRF/Bloctel, npm, Docker Hub

> This document records evidence used for stack decisions. Legal notes are **not legal advice**; operators must validate with counsel.

---

## 1. Asterisk

| Field | Finding |
| --- | --- |
| Role | SIP/media engine, WebRTC endpoints, recordings, ARI control |
| Latest (researched) | Asterisk 23.x current; 22.x stable/LTS-style deployments common |
| License | GPLv2 (engine) — run as separate process; do not link proprietary code into Asterisk |
| Docker | Strong community images (e.g. `andrius/asterisk`) with PJSIP, WebRTC, ARI |
| APIs | **ARI** (REST + WebSocket events) preferred for app control; AMI for legacy events |
| WebRTC | First-class via PJSIP `webrtc=yes`, WSS, DTLS-SRTP, ICE |
| Scalability | Proven; scale with dedicated media hosts + SIP edge later |
| Weaknesses | Ops complexity; RTP/NAT; security hardening required; not a dialer by itself |

**Verdict:** **Adopt** as the default telephony media engine for AtlasCall.

---

## 2. VICIdial

| Field | Finding |
| --- | --- |
| Role | Mature open-source predictive/outbound dialer on Asterisk |
| Activity (2025–2026) | Active SVN trunk; PHP 8 work; Asterisk 18+ support; API expansions |
| License | **AGPLv2** |
| Docker | **No official image**; community images uneven; often needs privileged/host networking |
| API | Agent + Non-Agent HTTP APIs; auth/rate-limit practices historically weak — must wrap securely |
| Weaknesses | Dated UX; hard to containerize cleanly; AGPL copyleft; ops heavy |

**Verdict:** **Optional adapter only** for self-hosted customers who need mature predictive pacing.  
**Do not** embed or modify VICIdial source inside AtlasCall.  
**Do not** make VICIdial required for Manual / Preview / Progressive (those live in AtlasCall + Asterisk ARI).

**SaaS impact:** Selling a hosted multi-tenant product built *by modifying* VICIdial creates AGPL obligations. Keep VICIdial as an external integrate-or-not subsystem.

---

## 3. FreePBX / Wazo / Issabel

| Platform | Fit for outbound sales dialer |
| --- | --- |
| FreePBX | Strong PBX GUI; **not** an outbound campaign dialer |
| Wazo | Modern API-first PBX; inbound/contact-center queues, **not** predictive outbound campaigns |
| Issabel | Legacy all-in-one; slow momentum for our use case |

**Verdict:** **Reject as core dialer**. Optional later for office inbound PBX alongside AtlasCall.

---

## 4. EspoCRM

| Field | Finding |
| --- | --- |
| License | **AGPLv3** (moved from GPLv3); commercial license available from vendor |
| Docker | Official Docker images |
| API | REST API suitable for sync adapters |
| SaaS risk | Hosting modified EspoCRM as SaaS triggers AGPL network copyleft concerns |

**Verdict:** **Optional CRM adapter** via REST. AtlasCall ships a **built-in sales CRM/pipeline** so the commercial product is not dependent on EspoCRM.

---

## 5. SIP.js vs JsSIP

| | SIP.js | JsSIP |
| --- | --- | --- |
| License | MIT | MIT |
| Language | TypeScript | JavaScript |
| Maintenance | Active (OnSIP) | Active |
| Fit | Contact-center style apps, modular API | Lean softphones |

**Verdict:** **SIP.js** for agent browser phone (TypeScript + Nest/Next stack alignment). Keep JsSIP as a documented alternative.

---

## 6. Kamailio / OpenSIPS

Useful later as SIP edge / load balancing / SBC front for multi-server scale.  
**Phase 0–10:** not required for ~5 agents. Design networking so an edge proxy can be inserted later.

---

## 7. Application stack candidates

| Component | Candidates | Direction |
| --- | --- | --- |
| Frontend | Next.js App Router + React + Tailwind + shadcn/ui | Adopt |
| API | NestJS (Fastify adapter) vs raw Fastify | **NestJS + Fastify** for modules/DI/OpenAPI |
| DB | PostgreSQL 17.x | Adopt |
| ORM | Prisma vs Drizzle | **Prisma** for migrations + Nest DX |
| Queue | BullMQ 6.x + Redis 7/8 | Adopt Redis + BullMQ |
| Auth | Sessions + Argon2id + optional TOTP | Adopt (not JWT-only for browser sessions) |
| Proxy | Caddy (auto HTTPS) or Nginx | **Caddy** default; Nginx documented |
| Tests | Vitest + Playwright + Supertest | Adopt |
| Monorepo | pnpm workspaces + Turborepo | Adopt |

---

## 8. France compliance research (critical)

**Checked:** 2026-08-27  
**Primary source:** [Service-Public — Démarchage téléphonique](https://www.service-public.gouv.fr/particuliers/actualites/A18384) (updated 2026-08-11)

### What changed (2026-08-11)

- Commercial cold calling is **forbidden by default** for all sectors.
- Allowed only if:
  1. Call relates to an **existing contract**, or
  2. Consumer gave **prior explicit opt-in consent** (free, informed, clear affirmative act).
- Consent duration **≤ 1 year**; **no tacit renewal**; easy withdrawal (including oral).
- Calling hours (when allowed): Mon–Fri **10:00–13:00** and **14:00–20:00**; no weekends/holidays (unless consumer consented to a specific off-hours slot).
- **Bloctel ended** on 2026-08-11 ([bloctel.gouv.fr](https://www.bloctel.gouv.fr/)).
- Abuse reports: **SignalConso** (DGCCRF).
- Legal refs cited by Service-Public: Loi n° 2025-594 art. 13; Décret n° 2026-662.

### Software implications

1. Compliance engine must be **consent-first**, not Bloctel-first.
2. Suppression lists remain (internal DNC / withdrawal), but **cannot replace opt-in**.
3. Store consent evidence: who, when, wording version, duration, proof reference, withdrawal.
4. B2B vs B2C must be modeled carefully — do **not** hardcode “B2B always allowed” without legal confirmation.
5. Fail-safe: unknown consent / unavailable compliance store → **DO NOT CALL**.

Detailed mapping: `docs/COMPLIANCE_FRANCE.md` (to be expanded in Phase 17; baseline started in DECISIONS).

---

## 9. Alternatives considered and rejected for core

| Tech | Why not core |
| --- | --- |
| Rebuilding predictive dialer day one | High risk; use VICIdial optionally later |
| FreePBX as dialer | Wrong product category |
| Embedding EspoCRM | AGPL + product lock-in |
| Microservices from day one | Overkill for ~5 agents |
| Polling-only live ops | Prefer WebSocket/SSE |
| JWT-only browser auth | Prefer httpOnly session cookies + CSRF strategy |

---

## 10. Research gaps / NOT VERIFIED

| Item | Status |
| --- | --- |
| Live SIP carrier connectivity | NOT VERIFIED — EXTERNAL DEPENDENCY REQUIRED |
| Real VICIdial Non-Agent API against current SVN | Deferred to Phase 10 |
| Production TURN/STUN for all NATs | Deferred; document Coturn |
| Legal classification of specific B2B calling scenarios | Requires counsel |
