# Decisions

**Product:** AtlasCall  
**Date:** 2026-08-27

Format: Context → Decision → Consequences. Deviations from the PDF are explicit.

---

## D001 — Product name

**Decision:** Temporary product name **AtlasCall**.  
**Why:** Neutral, professional; branding deferred.  
**Impact:** Configurable via organization branding settings (PDF §131).

---

## D002 — Modular monolith first

**PDF:** Suggests web + API + workers separable.  
**Decision:** Start as monorepo modular monolith (`web` / `api` / `worker`) on Compose.  
**Why:** ~5 agents; fastest path to correct domain boundaries without microservice ops tax.  
**Impact:** Can split processes/hosts later without rewriting domains.

---

## D003 — NestJS API instead of Next-only backend

**PDF:** NestJS **or** Next API layer.  
**Decision:** NestJS + Fastify adapter for API/workers; Next.js for UI.  
**Why:** Better DI, telephony long-lived connections, job isolation, OpenAPI, RBAC testing.  
**Impact:** Two Node apps to run locally (Compose makes this easy).

---

## D004 — Asterisk ARI primary; VICIdial optional

**PDF:** VICIdial / Asterisk both featured.  
**Decision:**
1. Default production path = **Asterisk + ARI** + AtlasCall dialer (manual/preview/progressive).
2. **ViciDialProvider** optional for predictive / existing VICIdial fleets.
3. **MockTelephonyProvider** mandatory.

**Why:**
- FreePBX/Wazo are not outbound dialers.
- VICIdial AGPLv2 + weak official containers conflict with future SaaS.
- Still honor “don’t reinvent mature telephony” by keeping Asterisk for media and offering VICIdial where it shines.

**Licensing:** Do not fork/modify VICIdial inside this repo.  
**Ops:** VICIdial deploy docs separate; not required for demo/CI.

---

## D005 — Built-in CRM; EspoCRM optional

**PDF:** EspoCRM integration emphasized.  
**Decision:** First-class pipeline/sales inside AtlasCall; EspoCRM via adapter.  
**Why:** AGPLv3 + SaaS plans; product must work standalone.  
**Impact:** Sync UI (last sync, errors, retry) still planned for adapters.

---

## D006 — France compliance is opt-in (post-2026-08-11)

**PDF:** Mentions Bloctel-style suppression heavily.  
**Reality (official):** Bloctel ended 2026-08-11; commercial cold call **opt-in by default**.

**Decision:** France compliance profile is **consent-first**:
- Eligible only with valid consent evidence or explicitly modeled lawful basis (e.g. existing contract — configurable, audited).
- Calling hours enforced.
- Internal suppression/withdrawal still mandatory.
- Unknown/unavailable compliance data → block dial.

**Sources:** Service-Public A18384; bloctel.gouv.fr end notice; Loi 2025-594; Décret 2026-662.  
**Risk:** Not legal advice — operators need counsel for edge cases (esp. B2B).  
**Doc:** Expand in `docs/COMPLIANCE_FRANCE.md` during Phase 17; engine stubs earlier.

---

## D007 — SIP.js over JsSIP

**Decision:** SIP.js for agent WebRTC softphone.  
**Why:** TypeScript, MIT, active maintenance, contact-center fit.

---

## D008 — Caddy default reverse proxy

**PDF:** Caddy or Nginx.  
**Decision:** Caddy for small self-host; Nginx recipes documented.  
**Why:** Automatic HTTPS reduces install failure rate.

---

## D009 — GitHub private repo

**Decision:** Publish to a **private** GitHub repository named `atlascall` (or user preference).  
**Why:** Call-center software + compliance design should not be public by default.  
**Status:** Connected — https://github.com/tinikneyy/atlascall (private), account `tinikneyy`.

---

## D010 — Phase order adjustment

**PDF phase order** places compliance late (Phase 17) after campaigns/telephony.

**Decision:** Implement a **minimal compliance eligibility stub (P0)** before any real outbound dial path (before Phase 10/12 production dialing). Full FR profile & evidence UX still Phase 17 depth.

**Why:** Fail-safe outbound rule is non-negotiable; easier than retrofitting.

---

## D011 — Future SaaS

**User intent:** Eventually sell as hosted web product.

**Decision (updated 2026-08-27):** Hosted SaaS with **subscriptions + bundled FR VoIP numbers** is now a **first-class track**, not only a future note. Self-host remains supported (billing/number modules optional via feature flags).

See `docs/SAAS_PRODUCT.md`.

---

## D012 — Stripe Billing + DID inventory (Kavkom-class)

**User ask:** Sell like Kavkom — subscriptions, VoIP numbers included.

**Decision:** Billing package + NumberProvider + commercial frontend + Prisma org/subscription/DID models. Demo includes paid test DID `+33184990042` for UI walkthroughs without a carrier.

---

## D013 — Supplier integrations are config-first

**User ask:** Integrate suppliers later; admin panel ready so only API keys are added.

**Decision:** Integrations catalog + `/app/admin/integrations` + sealed secrets store. Live adapters deferred until credentials exist.

---

## D014 — UI languages: English default + Albanian + French

**Clarification:** France was the first **compliance market**, not the UI language.

**Decision:** Default `en`; also `sq` and `fr` via cookie + language switcher. Dictionaries key-synced in tests.

---

## D015 — Interactive product demo (autodialer)

**User ask:** Why fewer modules? Want autodialer + test paid number + try everything without real calls.

**Decision:** Full demo navigation (leads, campaigns, autodialer, agent, live, callbacks, recordings, sales, reports, compliance) with simulated call flow. Banner states no real carrier call until purchased number + SIP.

---

## Product gap analysis (selected)

| Feature | Priority | Now / Later | Why |
| --- | --- | --- | --- |
| Consent-first FR engine + evidence | **P0** | Now (core path) | Law changed Aug 2026 |
| Fail-safe dial gate + telephony health gate | **P0** | Now | Spec + safety |
| MockTelephonyProvider + demo mode | **P0** | Now | Testability |
| Setup Doctor / `npm run doctor` | **P0** | Now | Operability |
| Emergency stop all campaigns | **P0** | With campaigns | Ops safety |
| Idempotency keys + event IDs | **P0** | With calls/webhooks | Correctness |
| Outbox + webhook retry/DLQ | **P1** | With webhooks | Reliability |
| Recording encryption + integrity checks | **P1** | With recordings | Security |
| Agent presence history | **P1** | With live ops | Supervision |
| Support diagnostic bundles (no secrets) | **P1** | With diagnostics | Supportability |
| Feature flags | **P1** | Early infra | Safe rollout |
| Saved views / global search | **P1** | After core CRUD | UX |
| Cost analytics | **P2** | Later | Business value |
| AI summaries (provider abstraction) | **P2** | After stable calling | Productivity; never eligibility authority |
| Whisper/barge | **P2** | Later | Legal/tech constraints |
| Predictive dialing | **P2** | Optional VICIdial | Complexity |
| Multi-tenant SaaS + Stripe + DID catalog | **P0** | Now (commercial track) | Sellable Kavkom-class product |
| Minute credit reservation | **P0** | With calls | Prevent unpaid overage |
| Inbound/IVR/SMS | **P3** | Roadmap | PDF future |

---

## Change log vs PDF (executive)

1. **Bloctel-centric compliance → opt-in consent-first** (law update).  
2. **VICIdial required → optional predictive provider**.  
3. **EspoCRM required → optional adapter; built-in CRM**.  
4. **Next-or-Nest → Nest API + Next UI**.  
5. **Compliance phase slightly pulled forward** for dial-safety stub.
