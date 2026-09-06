# LIVE Mode Fake Feature Audit

**Created:** 2026-09-06  
**Companion:** `docs/CURRENT_SYSTEM_AUDIT.md`  
**Rule:** Demo may simulate. LIVE (`authMode=real` + production API) must not pretend.

---

## Summary

| Layer | Quality |
|-------|---------|
| Web UI demo branches (`authMode !== "real"`) | Mostly well gated |
| Softphone simulation | Gated by `allowSoftphoneSimulation` (demo only) — default prop risk if omitted |
| **Server defaults** | **Weak** — mock telephony, silent recordings, seed repair |
| Agent honesty | **Weak** — default/reconnect “connected” |

---

## Findings

| FILE | PATTERN | LIVE RISK | ACTION |
|------|---------|-----------|--------|
| `apps/api/src/telephony/telephony.service.ts` | Default/fallback MockTelephonyProvider | **high** | Fail closed in production unless `ALLOW_MOCK_TELEPHONY=true` |
| `packages/config/src/index.ts` | `TELEPHONY_PROVIDER` default `mock` | **high** | Default `unconfigured` / require explicit |
| `packages/telephony/src/provider-registry.ts` | Unknown type → mock | **high** | Throw / reject |
| `packages/telephony/src/mock-provider.ts` | Simulated placeCall | **high** | Label TEST MODE; block in prod gate |
| `apps/api/src/recordings/recordings.service.ts` | silentWav + hasAudio true | **high** | hasAudio only if file exists |
| `packages/telephony/src/twilio-provider.ts` | demo.twilio.com TwiML default | **high** | Require explicit TwiML URL |
| `apps/api/src/seed/*` | SEED_ON_START / demo repair | **high** | Prod off by default |
| `apps/web/.../agent-client.tsx` | Reconnect / default connected | **high** | Health-driven status |
| `apps/web/.../agent-client.tsx` | Demo lead/KPI first paint | **med** | Empty loading state |
| `apps/web/src/components/agent-notes.tsx` | localStorage SoT | **med** | API persist or label device-only |
| `apps/web/.../scripts` + `scripta.ts` | LIVE fallback localStorage | **med** | Fail closed |
| `apps/web/.../live-client.tsx` | Listen/Coach/Transfer no-ops | **med** | Disable + NOT_SUPPORTED |
| `apps/api/.../billing.controller.ts` | public entitlements/demo | **med** | Protect or remove |
| `apps/api/.../numbers.service.ts` | MockNumberProvider | **med** | Explicit ALLOW_DEMO_NUMBERS only |
| Dialer/Autodialer/Reports demo timers & KPIs | setTimeout / hardcoded | **low** | Keep demo-only (already gated) |

---

## Top 15 isolation targets

1. Production refuse mock telephony without opt-in  
2. No silent boot fallback to mock when SIP configured  
3. Provider registry never silently mocks unknown types  
4. Recordings honesty  
5. Twilio TwiML required  
6. Agent phone status from health  
7. Disable SEED_ON_START in production  
8. Disable demo dial repair in production  
9. Numbers mock opt-in only  
10. Remove/protect entitlements/demo  
11. Agent empty first paint  
12. Hide unsupported live wall actions  
13. Notes API or explicit device-only  
14. Scripts fail closed on API error  
15. Softphone default authMode fail-closed  

---

## Status

- [x] Audit written  
- [ ] Production mock gate implemented  
- [ ] Recordings honesty  
- [ ] Agent phone status honesty  
- [ ] Remaining items tracked in CURRENT_SYSTEM_AUDIT execution plan  
