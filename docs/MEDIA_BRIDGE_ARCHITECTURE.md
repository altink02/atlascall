# Media Bridge Architecture — AtlasCall / ChezRelais AK

**Status:** Design only — **NOT IMPLEMENTED** in LIVE.  
**Rule:** UI must show `MEDIA_UNAVAILABLE` / `NOT_SUPPORTED` until a path below ships. Never put long-lived SIP passwords in the browser.

---

## 1. Current reality (2026-09)

| Layer | What exists | Gap |
|-------|-------------|-----|
| Signaling | Nest `TelephonyService` → CommPeak SIP INVITE (TCP) | CommPeak may still return SIP 503 (account/CLI) |
| SDP | Placeholder SDP on server UA | No real RTP negotiated with agent |
| Agent mic | Diagnostics panel only | No talk path |
| Softphone | LIVE forced `dialMode: "server"` | Correct honesty until bridge exists |
| Listen / Coach | Hidden / disabled | Needs media mixer |

Agents **cannot** hear or speak on LIVE outbound calls today. Signaling ≠ conversation.

---

## 2. Non‑negotiable constraints

1. **No SIP password in browser** for production trunks (CommPeak account secret stays server-side).
2. **Ephemeral credentials only** if any browser SIP/WebRTC registration is used (short TTL, scoped identity).
3. **One Call id** remains SoT; media session id maps to `Call.id`.
4. LIVE never fakes answered/connected audio.
5. Recordings require real RTP capture or provider recording URL — no silent WAV with `hasAudio: true`.

---

## 3. Recommended target architecture (Option A — preferred)

**Server-owned SIP + agent WebRTC via media gateway**

```
Agent browser
  └─ WebRTC (getUserMedia) ──WSS/DTLS──► Media Gateway (Asterisk / FreeSWITCH / LiveKit SIP / rtpengine)
                                              │
                                              ├─ RTP ↔ CommPeak / carrier (SIP trunk, server credentials)
                                              └─ optional recording / coach mix
Nest API
  └─ creates Call + placeOutbound signaling control
  └─ issues short-lived WebRTC join token (JWT) bound to callId + agentId
```

**Why preferred**

- Matches current “server dial” model already forced in LIVE.
- SIP secrets never leave the API/worker.
- Coach/listen can mix on the gateway later.
- Aligns with existing docs (`ARCHITECTURE.md` Asterisk + SIP.js against WSS).

**MVP slice**

1. Deploy Asterisk (or LiveKit SIP) with PJSIP trunk to CommPeak.
2. API: `POST /calls/:id/media-session` → `{ joinUrl, token, expiresAt }` or `NOT_CONFIGURED`.
3. Agent UI: join WebRTC only when token present; else show `MEDIA_UNAVAILABLE`.
4. Hangup tears down both SIP leg and WebRTC session.

---

## 4. Alternatives (explicit trade-offs)

| Option | Idea | Pros | Cons | Decision |
|--------|------|------|------|----------|
| **A** Gateway + WebRTC | Above | Secure, coachable | Ops cost (Asterisk/LiveKit) | **Choose for prod** |
| **B** Browser SIP.js to CommPeak | Pass SIP user/pass or temp creds to browser | Faster prototype | Secret leakage risk; hard coach; NAT | Reject for LIVE prod |
| **C** Click-to-call PSTN to agent phone | Carrier dials agent then customer | No browser media | Bad UX; double leg cost | Optional later |
| **D** Provider WebRTC SDK (Telnyx/Twilio Client) | Vendor JS SDK | Faster media | Lock-in; still need trunk plan | Optional if CommPeak path stays signaling-only |

---

## 5. API contract (future — do not fake)

```http
POST /telephony/calls/:callId/media-session
→ 200 { status: "ready", provider: "asterisk", token, iceServers, expiresAt }
→ 503 { code: "MEDIA_UNAVAILABLE", message: "Media bridge not configured" }
→ 501 { code: "NOT_SUPPORTED", message: "Media bridge not implemented" }
```

Until implemented, agent desktop and live wall **must** keep Listen/Coach/Transfer disabled with those codes.

---

## 6. Security checklist

- [ ] Media token TTL ≤ 120s, single-use or bound to callId
- [ ] Token includes `orgId`, `agentId`, `callId`; gateway enforces match
- [ ] No SIP digest realm/password in Next.js env for agent browsers
- [ ] TURN credentials ephemeral if used
- [ ] Audit log: `MEDIA_SESSION_ISSUED` / `MEDIA_SESSION_DENIED`

---

## 7. Relation to CommPeak SIP 503

Media bridge does **not** fix carrier 503. Portal must still show:

- Allowed Caller IDs (verified DID)
- Failed SIP Calls codes 100–141
- Tech prefix / dial format
- Balance / destination plan

Fix signaling first; then attach media.

---

## 8. Definition of done (media)

Not done when: softphone UI exists, mic permission works, diagnostic panel green.

**Done when:** agent hears ringback/callee and callee hears agent on a real call, with recording optional, and secrets never appear in browser Network tab.
