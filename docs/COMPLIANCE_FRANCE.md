# France Compliance Baseline — AtlasCall

**Status:** Research baseline (expand in Phase 17)  
**Checked:** 2026-08-27  
**Disclaimer:** Not legal advice. Operators must validate with counsel before production dialing.

---

## Official sources reviewed

| Source | URL | Date checked | Note |
| --- | --- | --- | --- |
| Service-Public — Démarchage téléphonique | https://www.service-public.gouv.fr/particuliers/actualites/A18384 | 2026-08-27 | Updated 2026-08-11 |
| Bloctel | https://www.bloctel.gouv.fr/ | 2026-08-27 | Service ended 2026-08-11 |
| SignalConso (DGCCRF) | https://signal.conso.gouv.fr/ | 2026-08-27 | Consumer reporting |
| Loi n° 2025-594 art. 13 | Official journal / Service-Public cite | 2026-08-27 | Via Service-Public |
| Décret n° 2026-662 | Official journal / Service-Public cite | 2026-08-27 | Via Service-Public |

---

## Rules → software implications

| Rule (as summarized by Service-Public) | Software implication |
| --- | --- |
| Commercial cold calling forbidden by default | Default campaign eligibility = **opt-in**; no “dial everyone” mode |
| Allowed with prior explicit consent OR existing contract basis | Store consent evidence **or** audited lawful-basis flag (configurable; counsel-reviewed) |
| Consent ≤ 1 year; no tacit renewal | `expiresAt` enforcement; expired → **BLOCK** |
| Easy withdrawal including oral | Agent disposition / suppression path must record withdrawal |
| Hours: Mon–Fri 10:00–13:00 and 14:00–20:00 (when calling is allowed) | Calling-hours engine in campaign TZ; holidays/weekends blocked by default |
| Bloctel ended | Do **not** treat Bloctel sync as primary; keep internal DNC/suppression |
| Abuse reporting via SignalConso | Ops docs should mention; not a software integration |

---

## Fail-safe policy (AtlasCall)

If any of the following is unknown/unavailable → **DO NOT PLACE CALL**:

- Consent status (when consent required)
- Suppression store
- Compliance store
- Calling hours evaluation
- Telephony health

No ordinary agent override.

---

## Open legal questions (require counsel)

1. Exact B2B commercial calling boundaries under the new regime.
2. What constitutes sufficient “existing contract” evidence for dial eligibility.
3. Cross-border calling into FR from outside FR.
4. Recording consent interplay with sales outbound.
