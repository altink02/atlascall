# Known Issues Prevention

Lessons from VICIdial, Asterisk, and FreePBX production incidents — and how AtlasCall is designed to prevent them.

This document summarizes recurring failure modes in legacy dialer/PBX stacks and maps each to concrete AtlasCall mitigations implemented or planned in the monorepo.

---

## 1. Compliance bypass under load

### Legacy problem (VICIdial / manual dialer configs)

- DNC lists stored in flat files or unindexed tables → lookups skipped under queue pressure.
- "Fail open" behavior: if suppression DB is slow, dial anyway.
- Agents manually dialing numbers that should be blocked.
- Consent status unknown but call proceeds.

### AtlasCall prevention

| Mitigation | Implementation |
|------------|----------------|
| **Fail-closed eligibility gate** | `packages/compliance/src/eligibility.ts` — `evaluateOutboundEligibility()` blocks on any missing/unknown consent, suppression unavailable, or telephony health unknown when `failClosed: true`. |
| **Explicit block reasons** | Typed `BlockReason` enum (`SUPPRESSION_LIST`, `MISSING_REQUIRED_CONSENT`, `COMPLIANCE_STORE_UNAVAILABLE`, etc.) for audit and UI messaging. |
| **Server-side enforcement** | Dial path goes through `CallsService.dial()` — UI cannot bypass compliance by calling carrier directly. |
| **Compliance UI module** | `/app/compliance` for DNC management, consent tracking, and rules configuration. |

**Rule:** Never dial when compliance store is unavailable in production (`failClosed: true`).

---

## 2. Duplicate / double dialing

### Legacy problem (Asterisk / VICIdial)

- Agent double-clicks dial; two channels open to same lead.
- Predictive dialer crash + restart re-queues in-flight numbers.
- No idempotency on AMI/callback retries.

### AtlasCall prevention

| Mitigation | Implementation |
|------------|----------------|
| **Idempotent dial** | `MockTelephonyProvider.placeCall()` deduplicates by `idempotencyKey`. `CallsService` passes `dto.idempotencyKey ?? dial-${userId}-${leadId}-${timestamp}`. |
| **Usage ledger idempotency** | Prisma `UsageLedgerEntry.idempotencyKey` is `@unique` — billing minutes cannot be double-counted. |
| **Call record first** | `CallsService` creates `Call` row before telephony attempt; failed dials mark `status: failed`. |

**Rule:** Every outbound dial request must carry a stable idempotency key per agent+lead+attempt window.

---

## 3. Database bloat and slow reporting

### Legacy problem (VICIdial)

- `vicidial_log`, `vicidial_closer_log`, `vicidial_agent_log` grow unbounded.
- Full table scans for daily reports → MySQL locks, dialer stalls.
- No soft-delete or archival strategy.

### AtlasCall prevention

| Mitigation | Implementation |
|------------|----------------|
| **Indexed query paths** | Prisma schema indexes on hot columns: `Lead` (`organizationId, phoneNormalized`, `organizationId, status`, `organizationId, deletedAt`), `Call` (`organizationId, startedAt`), `Callback` (`scheduledAt`), `SuppressionEntry` (`organizationId, permanent, expiresAt`). |
| **Soft delete** | `Lead.deletedAt` — queries filter deleted rows; no physical purge required for UI lists. |
| **Retention policy** | Recordings module surfaces `retainedUntil`; Settings hub documents retention. `CallRecording` indexed by org + date. |
| **Normalized phone/email** | Dedicated normalized columns for dedup lookups instead of `LIKE` on raw strings. |

**Rule:** No unindexed filter on lead/call list endpoints. Archive or partition tables >10M rows before predictive dialing at scale.

---

## 4. Telephony layer coupling and dev accidents

### Legacy problem (Asterisk / FreePBX)

- Developers hit production SIP trunk during local testing.
- No mock layer → every CI run needs real carrier credentials.
- Forced unhealthy trunk still accepts dial commands in some AGI scripts.

### AtlasCall prevention

| Mitigation | Implementation |
|------------|----------------|
| **Mock telephony provider** | `packages/telephony/src/mock-provider.ts` — in-memory provider for CI, demos, sandbox. |
| **Health-gated dial** | Mock provider throws `TELEPHONY_UNHEALTHY` when unhealthy; `CallsService` maps to HTTP 503. |
| **Provider abstraction** | `TelephonyProvider` interface — swap mock vs real carrier without changing call service. |
| **Demo mode** | Web `/api/demo/enter` — no JWT, no carrier; UI modules use seed data. |

**Rule:** Default `TELEPHONY_PROVIDER=mock` in dev/CI. Real trunk credentials only in production secrets.

---

## 5. CLI / caller-ID spoofing and regulatory exposure

### Legacy problem (FreePBX / SIP trunk misconfig)

- Outbound calls with unassigned or geographic-mismatched CLI.
- Campaign uses random CID from pool not owned by tenant.

### AtlasCall prevention

| Mitigation | Implementation |
|------------|----------------|
| **CLI validation** | `packages/numbers` — `assertOutboundCliAllowed()` on purchase and before dial. |
| **Assigned DID model** | `DidNumber` tied to `organizationId`; campaigns pick from assigned pool only. |
| **Numbers module** | `/app/numbers` — purchase/release with provider readiness checks. |

---

## 6. RBAC leakage across tenants

### Legacy problem (VICIdial multi-campaign)

- Supervisor sees all campaigns by default.
- API endpoints without org scope → cross-tenant data leak.

### AtlasCall prevention

| Mitigation | Implementation |
|------------|----------------|
| **Permission matrix** | `packages/rbac` — typed permissions per role. |
| **Org-scoped queries** | `CallsService`, `LeadsService` filter by `organizationId` unless `PLATFORM_SUPER_ADMIN`. |
| **Proxy RBAC** | `apps/web/src/app/api/proxy/[...path]/route.ts` — path-prefix checks before forwarding. |
| **Integration guard** | Integrations page redirects non-platform admins. |

---

## 7. Asterisk channel leaks and stuck agents

### Legacy problem

- Hangup not propagated → agent stuck "incall" in VICIdial.
- Zombie channels consume trunk capacity.

### AtlasCall prevention (planned / partial)

| Mitigation | Status |
|------------|--------|
| Explicit hangup API | `POST /calls/hangup` updates call status + endedAt |
| Agent status in Live wallboard | Demo wallboard; WebSocket agent state planned |
| Call timeout / max duration | Compliance rules stub; campaign max duration planned |

---

## 8. Integration secret sprawl

### Legacy problem (FreePBX custom AGI)

- API keys in world-readable config files.
- No test-before-enable workflow.

### AtlasCall prevention

| Mitigation | Implementation |
|------------|----------------|
| **Integration store** | Secrets separate from settings JSON |
| **Test endpoint** | `POST /admin/integrations/:id/test` before enable |
| **Proxy-only browser access** | Web never calls API with secrets in client bundle |

---

## 9. Billing drift and surprise overages

### Legacy problem

- Minute counting in CDR files disconnected from subscription limits.
- No hard stop when minutes exhausted.

### AtlasCall prevention

| Mitigation | Implementation |
|------------|----------------|
| **Entitlements package** | `@atlascall/billing` — `evaluateEntitlements()` returns `dialingEnabled` |
| **Usage ledger** | Idempotent minute deltas per org |
| **Billing UI** | `/app/billing` shows plan limits and trial status |

---

## 10. Operational checklist before production dial

1. Set `failClosed: true` on all outbound eligibility checks.
2. Confirm suppression list imported and `suppressionAvailable: true`.
3. Verify telephony health endpoint returns `healthy`.
4. Ensure all campaign DIDs are `assigned` to tenant org.
5. Run integration test (`/admin/integrations/:id/test`) for SIP/number provider.
6. Confirm DB indexes applied (`prisma migrate deploy`).
7. Use mock telephony in staging; real trunk only in production.
8. Monitor `COMPLIANCE_STORE_UNAVAILABLE` and `TELEPHONY_UNHEALTHY` error rates — treat as P1.

---

## Reference: key source locations

| Area | Path |
|------|------|
| Compliance gate | `packages/compliance/src/eligibility.ts` |
| Mock telephony | `packages/telephony/src/mock-provider.ts` |
| Dial service | `apps/api/src/calls/calls.service.ts` |
| RBAC | `packages/rbac/src/index.ts` |
| DB indexes | `apps/api/prisma/schema.prisma` |
| Web proxy RBAC | `apps/web/src/app/api/proxy/[...path]/route.ts` |
| Demo mode | `apps/web/src/app/api/demo/enter/route.ts` |
