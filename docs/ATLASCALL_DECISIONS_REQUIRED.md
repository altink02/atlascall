# AtlasCall — Decisions Required (Human Gate)

**Created:** 2026-08-31  
**Phase:** Research only  
**Rule:** Do not implement items marked **?** until user answers below.

Items already **locked** from prior sessions are listed for reference only (not re-asked).

---

## Already locked (do not re-debate without new request)

| Decision | Choice |
|----------|--------|
| Agent scripts | **Option D** — personal copy per agent/campaign; editable during calls |
| Support model | Landing `#support` + in-app tenant messages → platform super admin |
| Telephony until VoIP | Mock/simulated with honest banners |
| Implementation gate | User must say "implement Phase N" before coding |

---

## Decision 1 — Predictive dialing

**Why it matters:** Predictive mode changes legal exposure (abandon rates), infrastructure (multi-line pacing), and product complexity. VICIdial/ICTDialer excel here; Aircall targets SMB manual/progressive.

**Options:**
- **A.** Never build — manual + preview + progressive only  
- **B.** Build ratio dialing first (controlled abandon), predictive later  
- **C.** Full predictive in Phase 4 for high-volume customers only  
- **D.** Buy/integrate external dialer engine  

**Recommendation:** **A** for first 12 months; **B** only after 50+ agent deployments and legal review for France.

**If A:** Simpler hopper, lower compliance risk, faster MVP.  
**If C:** 3–6 month telephony project, needs AMD + abandon reporting.  
**If D:** Vendor lock-in but faster time-to-market.

---

## Decision 2 — Billing gate before dial

**Why it matters:** Blocks revenue leakage vs friction for trials.

**Options:**
- **A.** Must have active paid subscription to dial (hard block)  
- **B.** Trial with minute cap, then block  
- **C.** Configure-first, pay-later (warn only)  
- **D.** Manual override by platform admin per tenant  

**Recommendation:** **B** — trial minutes in plan + hard block when exhausted.

**If A:** Lost trials who need to test telephony.  
**If C:** Abuse risk without strict caps.

---

## Decision 3 — Spy / whisper / barge

**Why it matters:** Requires carrier/WebRTC features; supervisor value vs privacy law (France notification requirements).

**Options:**
- **A.** Do not build (recordings + wallboard only)  
- **B.** Listen-only (silent monitor)  
- **C.** Full whisper + barge like Aircall  
- **D.** Defer until enterprise tier  

**Recommendation:** **D** with **B** as first step if VoIP provider supports it.

**If A:** Supervisors rely on post-call QA only.  
**If C:** Legal review + telephony cost; high implementation complexity.

---

## Decision 4 — Sales module scope

**Why it matters:** Schema exists (`Sale`, `Product`) but UI is demo-only. Builds CRM scope.

**Options:**
- **A.** Remove sales UI until post-MVP  
- **B.** Simple kanban (deals linked to leads) — no products catalog  
- **C.** Full products + deals + revenue reports  
- **D.** Integrate HubSpot/Salesforce instead of native sales  

**Recommendation:** **A** or **B** — native lightweight deals if outbound sales is core ICP.

**If C:** +6 weeks, overlaps CRM competitors.  
**If D:** Faster if customers already on HubSpot.

---

## Decision 5 — Inbound / blended calling

**Why it matters:** Doubles telephony scope (queues, IVR, inbound routing).

**Options:**
- **A.** Outbound-only (AtlasCall positioning)  
- **B.** Inbound callbacks only (return missed outbound)  
- **C.** Full blended inbound queues  

**Recommendation:** **A** for MVP; **B** in Growth if customers request.

**If C:** Asterisk/IVR-level complexity or Twilio TaskRouter.

---

## Decision 6 — VoIP provider priority

**Why it matters:** Determines adapter order and SIP vs REST architecture.

**Options:**
- **A.** Twilio first (widest docs, Flex patterns)  
- **B.** Telnyx first (cost, WebRTC)  
- **C.** OVH Telecom (France locality)  
- **D.** SIP trunk to existing PBX (Asterisk/Wazo)  

**Recommendation:** **A + B** dual adapter; **C** when FR production customers confirmed.

**User stated:** Will buy VoIP later — confirm which when purchasing.

---

## Decision 7 — Email notification scope

**Why it matters:** SMTP infrastructure, template maintenance, deliverability.

**Options:**
- **A.** In-app notifications only  
- **B.** Critical emails only (password reset, approval, callback due)  
- **C.** Full Novu-style multi-channel  
- **D.** External service (Resend/SendGrid) managed templates  

**Recommendation:** **D + B** — transactional provider, minimal templates.

**If A:** Agents must keep app open for callback alerts.

---

## Decision 8 — MFA / SSO timing

**Why it matters:** Enterprise deals vs implementation cost.

**Options:**
- **A.** Defer past Phase 3  
- **B.** TOTP MFA in Phase 4  
- **C.** SSO (Google/Microsoft) in Phase 4  
- **D.** Both B + C before any enterprise sales  

**Recommendation:** **B** before **C** — simpler, helps platform admins first.

---

## Decision 9 — Platform impersonation

**Why it matters:** Support efficiency vs security/audit burden.

**Options:**
- **A.** Never impersonate — use admin reset password + screen share  
- **B.** Impersonate read-only  
- **C.** Impersonate full tenant admin (audited, time-boxed)  

**Recommendation:** **A** until audit log UI exists; then **C** with 1-hour session limit.

**If C:** Must log every action with `impersonatedBy` flag.

---

## Decision 10 — Local presence / caller ID rotation

**Why it matters:** Answer rate optimization vs carrier cost and FR CLI rules.

**Options:**
- **A.** Single caller ID per campaign  
- **B.** Number pool rotate per dial  
- **C.** Geo-matching local presence (CloudTalk-style)  

**Recommendation:** **A** for MVP; **B** only if carrier supports and compliance allows.

---

## Decision 11 — Answering machine detection (AMD)

**Why it matters:** Outbound efficiency vs false positives dropping live answers.

**Options:**
- **A.** No AMD — agent hears voicemail  
- **B.** Carrier AMD (Twilio AMD) with conservative settings  
- **C.** Custom AMD pipeline  

**Recommendation:** **A** MVP; **B** optional campaign flag later.

---

## Decision 12 — Script conditional branching

**Why it matters:** Script editor complexity for admins.

**Options:**
- **A.** Linear sections only (opening, objection, close) — current direction  
- **B.** Simple if/else on disposition or lead field  
- **C.** Visual flow builder (Aetherdesk-style)  

**Recommendation:** **A** + variable substitution; **B** in Growth if needed.

---

## Decision 13 — Custom roles beyond 4 enum roles

**Why it matters:** Enterprise flexibility vs RBAC complexity.

**Options:**
- **A.** Keep PLATFORM_SUPER_ADMIN, TENANT_ADMIN, SUPERVISOR, AGENT fixed  
- **B.** Add configurable permission toggles per role (no new roles)  
- **C.** Full custom role CRUD  

**Recommendation:** **A** through Phase 3; **B** if customers need granular supervisor powers.

---

## Decision 14 — Supervisor campaign edit rights

**Why it matters:** Separation of duties.

**Options:**
- **A.** Supervisor monitor-only (live, recordings, callbacks)  
- **B.** Supervisor can edit campaigns and scripts  
- **C.** Supervisor can pause/resume campaigns only  

**Recommendation:** **C** — operational control without config chaos.

---

## Decision 15 — CRM integration priority

**Why it matters:** Dev bandwidth; customer expectations.

**Options:**
- **A.** Webhooks only (generic)  
- **B.** HubSpot native  
- **C.** Salesforce native  
- **D.** Zapier/Make documentation only  

**Recommendation:** **A** first, then **B** OR **C** based on first 5 customer stacks.

---

## Decision 16 — Self-host Novu vs build notification inbox

**Why it matters:** Maintenance vs speed.

**Options:**
- **A.** Continue custom Prisma notifications + bell UI  
- **B.** Embed Novu Inbox component  
- **C.** Self-host full Novu stack  

**Recommendation:** **A** through Production; revisit **B** if email/push channels needed.

---

## Decision 17 — Data residency / EU hosting

**Why it matters:** France-first compliance customers.

**Options:**
- **A.** Single region (Render US + Vercel) with DPA  
- **B.** EU API region option (Render Frankfurt)  
- **C.** Per-tenant region selection  

**Recommendation:** **B** before marketing heavily in FR.

---

## Decision 18 — Agent edit shared master script?

**Why it matters:** Option D locked personal copy — confirm supervisors can edit master.

**Options:**
- **A.** Only TENANT_ADMIN edits master  
- **B.** SUPERVISOR can edit master  
- **C.** Agents suggest edits → approval queue  

**Recommendation:** **A** default; **B** if small teams without dedicated admin.

*(Option D for agent personal copy remains locked.)*

---

## How to respond

Reply with decision numbers and choices, e.g.:

```
1:A, 2:B, 3:D, 4:B, 5:A, 6:A, ...
```

Or: **"Implement Foundation phase"** to start Category A work only.

**No implementation begins until you answer or explicitly approve a phase.**
