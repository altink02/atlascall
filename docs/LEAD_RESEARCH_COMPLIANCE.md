# Lead Research — Compliance notes

**Not legal advice.** Operators must validate with counsel before any commercial calling.

## Design rules encoded in the tool

1. Consent defaults to `UNKNOWN` / `NOT_PROVIDED` — never inferred from address or phone alone.
2. Missing/invalid/withdrawn consent ⇒ `contactabilityStatus = NOT_CALLABLE` (hard blocker).
3. A lead may be `QUALIFIED` on ownership/residence and still `NOT_CALLABLE`.
4. Approve → `READY_FOR_EXPORT` requires verified ownership path, primary residence (when required), `consent=VALID`, valid phone.
5. `REQUESTED_CALLBACK` lead type exists for narrow request-for-information workflows; evidence fields required — not a general marketing opt-in.
6. Housing energy-renovation / heat-pump style offers face specific FR telephone prospecting restrictions (from 2026-08-11). The tool must **not** label “ready for heat-pump calling” merely because a house owner was found online.

## References (user-provided)

- https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000051830285/2026-08-11  
- https://www.legifrance.gouv.fr/codes/id/LEGISCTA000054491445/2026-08-11  
- https://www.cnil.fr/fr/reutilisation-de-vos-donnees-publiees-sur-internet-des-fins-commerciales  

## ARCEP numbering

01–05 geographic numbers: no geographic-location constraint since 1 Jan 2023.  
Phone prefix fields are **sorting/research metadata only**.
