# Telephony Diagnostic Runbook

**Product:** ChezRelais AK / AtlasCall  
**Updated:** 2026-09-06

## Principles

- Never claim a call succeeded without provider confirmation.
- Never expose SIP passwords.
- Prefer **structured diagnostics** (`machineCode`, `humanMessage`, `operatorAction`, `retryable`).
- LIVE mode must not use MockTelephonyProvider unless `ALLOW_MOCK_TELEPHONY=true`.

## Quick checks

| Symptom | Likely cause | Operator action |
|---------|--------------|-----------------|
| `CONFIGURATION_ERROR` / NOT CONFIGURED | Missing `SIP_PROVIDER` | Set `SIP_PROVIDER=commpeak` + credentials |
| REGISTER timeout | UDP blocked on PaaS | `SIP_TRANSPORT=tcp` |
| REGISTER 401/403 | Bad password / IP ACL | Reset SIP password; clear ACL |
| INVITE 100 then stuck | Client stopped on provisional | Fixed: wait for final response |
| INVITE 503 | CommPeak routing/CLI/plan | Portal → Failed SIP Calls, Allowed Caller IDs, balance, tech prefix |
| Empty BFF error | Render cold start / empty body | Wake API; retry; check `/health/live` |
| `Unknown call` on poll | callId ≠ SIP id | Fixed: reuse DB callId as SIP Call-ID |
| Mic “works” but no talk | No media bridge | Expected until WebRTC/gateway ships — status must say MEDIA UNAVAILABLE |
| Phone shows connected without SIP | Fake UI reconnect | Fixed: LIVE reconnect uses `/telephony/health` |
| Recording plays silence | Placeholder WAV | Fixed: `AUDIO_UNAVAILABLE` unless file exists |

## CommPeak-specific

1. Portal → SIP Accounts → status Active  
2. Password matches `SIP_PASSWORD` / integration secret  
3. No IP ACL (Render egress IPs change)  
4. Allowed Caller IDs: verified DID if required  
5. Failed SIP Calls report for codes 100–141  
6. Prefer TCP: `SIP_TRANSPORT=tcp`  
7. Optional: `SIP_TECH_PREFIX`, `SIP_DIAL_FORMAT=digits|e164|00`, `SIP_CALLER_ID=+E164`

## Agent media (current truth)

Server-owned INVITE is **signaling**. There is **no** agent RTP/WebRTC talk path in LIVE yet.

Show: `MEDIA UNAVAILABLE` / `NOT CONFIGURED` for mic talk until a secure session/gateway exists.

## Health endpoints

- `GET /health/live`
- `GET /telephony/health` (JWT)
- Logs: `[sip:commpeak]`, `[telephony:commpeak]`

## After every deploy

1. Confirm Render deploy `live` on expected commit  
2. Login admin  
3. Telephony health → healthy REGISTER  
4. Test call to known number  
5. Poll until ringing/answered/**failed with SIP code** — never silent empty error  
