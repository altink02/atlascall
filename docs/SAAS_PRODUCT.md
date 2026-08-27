# SaaS Commercial Product Plan

**Product:** AtlasCall (hosted + self-hosted)  
**Date:** 2026-08-27  
**Competitor reference:** Kavkom-class cloud call-center + virtual numbers (France-first)

> This document turns the user's commercial goal ("sell like Kavkom, include VoIP numbers, subscriptions") into an engineering plan. It does **not** authorize illegal dialing, number spoofing, or ARCEP evasion.

---

## 1. Product positioning

| Mode | Who | What they get |
| --- | --- | --- |
| **Hosted SaaS** | SMBs / agencies | Multi-tenant AtlasCall + subscription + optional bundled DIDs + minutes |
| **Self-hosted** | Privacy / regulated buyers | Same app; bring-your-own SIP; billing module optional/off |

Primary sellable SKU (v1 hosted):

1. **Seat subscription** (per agent / month)
2. **Number rental** (geographic FR DIDs first; mobile only if provider + ARCEP path allows)
3. **Usage** (outbound minutes, recording storage overage)
4. **Add-ons** (extra campaigns, CRM sync, WebRTC softphone seats)

---

## 2. What Kavkom-like products emphasize (adopt / defer)

| Capability | Priority | AtlasCall approach |
| --- | --- | --- |
| Browser softphone + cloud PBX | P0 | Asterisk/WebRTC + SIP.js |
| Virtual numbers (FR 01–05) | P0 | `NumberProvider` + inventory + assignment |
| Number portability | P1 | Provider API + ops workflow |
| Predictive dialer | P2 | Optional VICIdial / later pacing |
| CRM + scripts + recording | P0 | Built-in |
| Live supervision | P1 | Wallboard + later whisper/barge (legal gate) |
| Unlimited FR packages | P1 | Plan entitlements + carrier rate cards |
| API | P1 | OpenAPI + API keys |
| Subscription checkout | P0 for SaaS | Stripe Billing (EU VAT-ready) |

Open-source patterns reviewed:

- **DialN** — credit wallet + Stripe/Razorpay + per-minute markup (adopt credit ledger idea)
- **LeadHunterOS** — RLS multi-tenancy + reserved credits at call-start (adopt reservation pattern)
- **PolicyJar** — Telnyx DID + Stripe optional (adopt NumberProvider adapter shape)
- **OpenTeleCRM** — Asterisk ARI + tenant wrapper (aligns with our Asterisk path)

---

## 3. Architecture for sellable SaaS

```
Marketing site (apps/web public)
   → Signup / Checkout (Stripe Checkout + Customer Portal)
   → Tenant provisioner (org + owner + default plan)
   → App (RBAC inside tenant)

BillingService
   plans, subscriptions, invoices, usage meters, entitlements

NumberInventoryService
   catalog → reserve → provision → assign → release
   NumberProvider: Mock | Telnyx | Twilio | OVH | WholesaleSIP

CallUsageMeter
   start: reserve estimated minutes
   end: settle actual duration
   fail: release reservation
```

**Hard rule:** Outbound still goes through compliance gate **before** dial. Billing never overrides compliance.

---

## 4. Plans (initial catalog — editable)

| Plan | Seats incl. | FR DIDs incl. | Minutes incl. | Target |
| --- | --- | --- | --- | --- |
| Starter | 3 | 1 | 500 | Solo / tiny team |
| Growth | 10 | 5 | 5 000 | SMB outbound |
| Scale | 50 | 20 | 25 000 | Agency |
| Enterprise | custom | custom | custom | Contract |

Overage: per-minute + per-DID + storage GB.

---

## 5. France DID / VoIP legal-ops constraints

1. Geographic numbers require provider compliance + often local presence docs.
2. Mobile (06/07) have stricter ARCEP usage rules — **do not** present mobile CLI on fixed VoIP outbound without a compliant path.
3. AtlasCall must store: allocation evidence, end-user identity, KYC status, portability tickets.
4. Until a real wholesale/Telnyx/OVH account exists: **MockNumberProvider** + admin "manual DID attach".

**NOT VERIFIED — EXTERNAL DEPENDENCY REQUIRED:** live DID purchase against a carrier.

---

## 6. Implementation phases (commercial track)

| Phase | Deliverable |
| --- | --- |
| C0 | Docs + domain packages (`billing`, `numbers`) + feature flags |
| C1 | Prisma: Organization, Plan, Subscription, DidNumber, UsageLedger |
| C2 | Stripe Checkout + webhook + Customer Portal |
| C3 | Entitlement middleware (seats, DIDs, dialing enabled) |
| C4 | Admin Number Catalog + assign to campaign/agent |
| C5 | Marketing landing + pricing + signup UX |
| C6 | Usage metering on mock calls → real calls |
| C7 | Self-serve onboarding wizard tied to plan |

Core outbound product phases (auth, leads, campaigns…) continue in parallel.

---

## 7. Security / trust for a paid product

- Tenant isolation (orgId on all business rows; later Postgres RLS)
- Stripe webhook signature verification
- No client-trusted prices (server computes Checkout line items)
- Audit: plan changes, DID assign/release, top-ups
- Kill switch: suspend tenant dialing on unpaid / abuse

---

## 8. Decision summary

**PDF said:** self-hosted first; multi-tenant SaaS later.  
**User now wants:** sellable hosted product with subscriptions + included VoIP numbers.  
**We do:** keep self-host path, **add hosted SaaS track as first-class**, Stripe billing, DID inventory, commercial frontend — without delaying fail-safe outbound core.
