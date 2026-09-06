# Open-source reference audit — AtlasCall

**Created:** 2026-09-06  
**Rule:** Study patterns only. Do **not** copy GPL/AGPL code into this repo. Prefer Apache-2.0 / MIT / BSD when adapting.

---

## 1. Purpose

Map reference projects to AtlasCall modules, license posture, and what we may reuse (ideas vs code).

Parent inventories: `GITHUB_REFERENCES_EXTENDED.md`, `GITHUB_CODE_ADOPTION_MAP.md`, `REFERENCE_MATRIX.md`.

---

## 2. License posture (verify before any copy)

| Project | Typical license | AtlasCall stance |
|---------|-----------------|------------------|
| VICIdial | AGPL-ish community | **Workflow only** — no code copy |
| GOautodial | AGPL | **Workflow only** |
| OMniLeads | GPL | **Workflow / UX only** |
| Asterisk | GPL | **Deploy as sidecar** — do not vendor sources |
| Wazo | GPL | Architecture ideas; calld event model |
| Twenty CRM | AGPL | Patterns; careful if embedding |
| Chatwoot | MIT | Safe to study UI/notification patterns |
| SIP.js | MIT | Already used where softphone returns |
| LiveKit | Apache-2.0 | Preferred media bridge candidate |
| Capellia / LiveKit CC | Check per-repo | Hopper workflow; license gate before copy |

Always re-check SPDX on the exact commit before importing files.

---

## 3. Module → reference map (what we took)

| AtlasCall area | Reference | What we adopted | What we did **not** copy |
|----------------|-----------|-----------------|---------------------------|
| Pre-dial / DNC | VICIdial eligibility | Fail-closed reasons; attempt limits | Dialer PHP |
| Hopper leases | Capellia Redis hopper | DB CAS lease + TTL | Redis-only queue |
| Campaign preflight | OmniLeads | Structured BLOCKED checklist | Django UI |
| Emergency stop | Spec §21 / OmniLeads ops | Org freeze + stop running campaigns | Their stack |
| Agent desktop honesty | OpDesk / Chatwoot | Empty LIVE first paint; hide unsupported | Asterisk AMI panel |
| Media bridge | Asterisk / LiveKit / SIP.js | Architecture doc Option A | Runtime media (not shipped) |
| Softphone | SIP.js | LIVE forced `dialMode: server` until bridge | Browser SIP password |
| CRM / sales | Twenty | Disposition→deal later | AGPL app embed |
| Support / notifs | Chatwoot | DB-backed notifications | Full helpdesk fork |
| Live wall | OpDesk / OmniLeads | Hide Listen/Coach until media | Spy/whisper media path |

---

## 4. Active decisions

1. **Media:** Prefer LiveKit SIP or Asterisk as gateway; never put CommPeak SIP password in the browser (`docs/MEDIA_BRIDGE_ARCHITECTURE.md`).
2. **Hopper:** Postgres leases first; Redis optional for multi-region later.
3. **Predictive dial:** Deferred — not in supported dial modes.
4. **Open-source imports:** Require license note in PR description when adding third-party files.

---

## 5. Gaps still open (reference-driven)

| Gap | Best reference | Blocker |
|-----|----------------|---------|
| Agent talk path | LiveKit / Asterisk WebRTC | Gateway deploy + CommPeak SIP 503 |
| Wall Listen/Coach | OpDesk AMI / media mix | Needs media bridge |
| Predictive pacing | VICIdial / Capellia | Explicitly deferred |
| Recording ingest | Asterisk / carrier API | No RTP capture yet |

---

## 6. Definition of “studied”

A reference is **studied** when this file (or `GITHUB_CODE_ADOPTION_MAP.md`) lists:

- license class
- module mapping
- adapt vs defer decision

It is **not** “implemented” until AtlasCall E2E behavior exists under LIVE honesty rules.
