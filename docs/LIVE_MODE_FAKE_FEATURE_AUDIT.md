# LIVE Mode Fake Feature Audit

**Created:** 2026-09-06  
**Updated:** 2026-09-06  
**Companion:** `docs/CURRENT_SYSTEM_AUDIT.md`  
**Rule:** Demo may simulate. LIVE (`authMode=real` + production API) must not pretend.

---

## Summary

| Layer | Quality |
|-------|---------|
| Web UI demo branches (`authMode !== "real"`) | Mostly well gated |
| Softphone simulation | Gated by `allowSoftphoneSimulation` (demo only) |
| Server defaults | Fail-closed mock / unconfigured unless `ALLOW_MOCK_TELEPHONY` |
| Agent honesty | Trunk-ready label; dial errors surface `operatorAction` |
| Recordings | `hasAudio` / stream fail-closed |
| Notes / Scripts | API SoT in LIVE |

---

## Findings

| FILE | PATTERN | LIVE RISK | ACTION | STATUS |
|------|---------|-----------|--------|--------|
| `apps/api/src/telephony/telephony.service.ts` | Default/fallback Mock | high | Opt-in `ALLOW_MOCK_TELEPHONY` only | Done |
| `packages/config` | TELEPHONY_PROVIDER default | high | Default `unconfigured` | Done |
| `packages/telephony/src/provider-registry.ts` | Unknown → mock | high | Throw; mock opt-in only | Done |
| `apps/api/src/recordings/recordings.service.ts` | silentWav + hasAudio | high | File-backed only | Done |
| `packages/telephony/src/twilio-provider.ts` | demo TwiML | high | Require TwiML URL | Done |
| `apps/api/src/bootstrap-seed.ts` | demo outbound repair | high | Prod off unless `ALLOW_DEMO_OUTBOUND_REPAIR` / `SEED_ON_START` | Done |
| `apps/web/.../agent-client.tsx` | phone status / transfer | med | Health-gated; Transfer/DTMF NOT_SUPPORTED | Done |
| `apps/web/.../agent-client.tsx` | dial errors | med | Show diagnostic.operatorAction | Done |
| `apps/web/.../notes` / scripts | localStorage SoT | med | API / fail-closed | Done |
| `apps/web/.../live-client.tsx` | Listen/Coach no-ops | med | Disabled unsupported | Done |

---

## Remaining (not fake — real blockers)

1. CommPeak INVITE → SIP 503 (carrier portal: Failed SIP Calls, Allowed CLI, tech prefix, plan)
2. Agent talk path / media bridge (`docs/MEDIA_BRIDGE_ARCHITECTURE.md`)
3. Doctor panel richer SIP/media diagnostics
4. Durable multi-instance live call map (Redis) if scaling API

---

- [x] Softphone `authMode` required (no silent demo default)
- [x] Demo billing entitlements gated in production
- [x] `NUMBER_PROVIDER` defaults to `unconfigured`; demo numbers explicit opt-in
- [x] Platform admin emergency stop org picker (`platform/organizations`)
- [x] Dialer surfaces `operatorAction`
- [x] `SIP_TECH_PREFIX` in config + CommPeak env setter
- [ ] Browser Doctor page (mic panel exists; full SIP doctor still open)
- [ ] CallEvent timeline UI polish
- [ ] App-shell emergency / SIP-down banners