# Architecture

**Product:** AtlasCall  
**Date:** 2026-08-27  
**Style:** Modular monolith + workers + separate telephony

---

## 1. Goals

- Self-hosted outbound sales call center for ~5 agents initially, scalable later.
- One browser control plane for operators (hide Asterisk/SIP/Redis complexity).
- Fail-safe outbound: compliance & telephony health **before** dial.
- Clean path to a future multi-tenant hosted product (SaaS) without AGPL entanglement.

---

## 2. High-level topology

```
Internet
   │
   ▼
Caddy / Nginx (TLS)
   │
   ├──────────────► apps/web (Next.js)     # Admin, Agent Desktop, Ops
   │                     │
   │                     ▼ HTTPS/WSS
   └──────────────► apps/api (NestJS)      # REST, OpenAPI, SSE/WS fanout
                         │
          ┌──────────────┼──────────────┐
          ▼              ▼              ▼
     PostgreSQL        Redis        Integrations
          ▲              │         (CRM/webhooks/email)
          │              ▼
          │         apps/worker (BullMQ)
          │
          ▼
   packages/telephony ── TelephonyProvider
          │
     ┌────┴────┐
     ▼         ▼
 Asterisk   VICIdial (optional)
     │
     ▼
  SIP carrier (FR)
```

Components may run on one VPS (Compose) or separate hosts later. **No single-host assumptions in config.**

---

## 3. Repository layout (monorepo)

```
apps/
  web/          # Next.js UI
  api/          # NestJS HTTP + WS
  worker/       # Background jobs
packages/
  types/        # Shared DTOs / events
  config/       # Env schema (Zod)
  telephony/    # TelephonyProvider + implementations
  compliance/   # Eligibility engine (pure, testable)
  ui/           # Shared UI primitives (optional early)
docs/
scripts/
docker/
```

---

## 4. Domain modules (API)

Aligned with PDF, implemented as Nest modules:

`auth`, `users`, `roles`, `teams`, `leads`, `campaigns`, `calls`, `queue`, `callbacks`, `sales`, `products`, `recordings`, `reports`, `compliance`, `consents`, `suppression`, `crm`, `webhooks`, `notifications`, `audit`, `settings`, `health`, `jobs`, `telephony`

Boundaries:

- Controllers → thin
- Services → business rules
- Repositories → Prisma
- Providers → external systems

---

## 5. Critical outbound path

```
Lead selected
  → E.164 normalize + validate
  → Campaign rules
  → Suppression
  → Consent / eligibility (FR profile)
  → Calling hours (campaign TZ)
  → Attempt limits
  → Agent eligibility / presence
  → Telephony health
  → PLACE CALL (idempotent command)
```

If any required check is **unknown/unavailable** → **BLOCK**.  
No agent-level compliance bypass.

---

## 6. Realtime

- Agent presence, live wallboard, call state: **WebSocket or SSE** from API.
- Asterisk ARI events ingested by API/worker → normalized domain events → fanout.
- Event IDs + processed-event store for deduplication.

---

## 7. Security architecture (baseline)

- Argon2id passwords; httpOnly secure cookies; optional TOTP.
- RBAC enforced server-side on every route.
- Recordings behind auth + short-lived URLs; access audited.
- Secrets in env/secret store — never in Git.
- Postgres/Redis not published to internet.
- AMI/ARI bound to private network.
- CSV upload safeguards (formula injection, size, MIME).
- Webhook signing + retries + delivery log.
- Audit log append-only from app UI.

---

## 8. Data

- PostgreSQL as system of record.
- UTC storage; display in user/campaign timezone.
- Soft delete only where product requires recovery; hard delete for retention jobs.
- UUIDs for public IDs.

---

## 9. What we build vs integrate

| Capability | Approach |
| --- | --- |
| Admin/Agent UI, CRM pipeline, leads, compliance, reports, backups UI | **Custom AtlasCall** |
| Manual/Preview/Progressive dialing | **Custom** orchestration + Asterisk |
| SIP/RTP/WebRTC media | **Asterisk** |
| Predictive dialing | **Optional VICIdial** |
| External CRM | **Adapters** (EspoCRM REST, generic REST, webhooks) |
| Browser phone | **SIP.js** against Asterisk WSS |

---

## 10. Environments

`development` | `test` | `staging` | `production` | `demo` | `sandbox`

- **Demo:** MockTelephonyProvider + seed data.
- **Sandbox:** real integrations allowed; production dialing blocked; allowlisted test numbers only.

---

## 11. Observability

- Structured JSON logs with `requestId` / `callCorrelationId`.
- Health endpoints + `npm run doctor`.
- Admin Diagnostics / Setup Doctor / Command Center (phased).

---

## 12. Future SaaS extension points (not built now)

- Organization/tenant ID on all business tables.
- Per-tenant isolation strategy (schema or row-level) decided before multi-tenant launch.
- Billing, metered minutes, and carrier multi-tenant routing deferred.

Design tables with optional `organizationId` early **only where cheap**; avoid full multi-tenant complexity until productized.
