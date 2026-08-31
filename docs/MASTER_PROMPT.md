# Master Prompt — AtlasCall (SuperProject)

**Primary source of truth:** [`SPEC.md`](../SPEC.md) (full product specification, 162 sections, phases 0–26)

**Implementation command (GitHub research + audit):** [`GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md`](./GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md) — saved from user prompt 2026-08-31

**This file:** Consolidated index + session-specific requirements added after the original spec.

**Last updated:** 2026-08-31

---

## How to use this document

1. Read **`SPEC.md`** first for architecture, product scope, compliance, telephony, and phase plan.
2. Read **`docs/GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md`** — full audit/research/implementation rules (Category A vs B decisions).
3. Read **`docs/AI_HANDOFF.md`** for current repo state, user rules, and what's already built.
4. Read **Section B below** for the Full QA / UX / RBAC / i18n audit task.
5. Read **Section C below** for Platform Super Admin requirements.
6. **Do not start implementation without asking the user** which modules/features to tackle next.

---

## Decision rule (from implementation command)

| Category | Action |
|----------|--------|
| **A — Clearly necessary** | Fix without asking (broken buttons, i18n gaps, permission leaks, dead UI, etc.) |
| **B — Product decision** | **STOP and ask user** (new roles, telephony strategy, Support meaning, script edit permissions, new modules, etc.) |

---

## A. Core principles (from SPEC.md)

- Real self-hosted / SaaS call-center product — not a mockup
- Telephony via adapters (Mock → Asterisk/VICIdial) — do not reinvent SIP
- Compliance **before** dial — fail-safe: when uncertain, DO NOT CALL
- France = first compliance market; UI languages: **en**, **fr**, **sq**
- Every major feature: tests, health checks, no fake success
- Work in phases (see SPEC §158); say "partially complete" if tests/docs missing
- Only ask user for: business decisions, credentials, paid services, destructive prod actions

---

## B. Full QA / UX / RBAC / i18n task (2026-08-30 session)

Audit and fix existing app — **do not rebuild from scratch**.

### Must work in: English, French, Albanian

### Modules to audit end-to-end (UI → API → DB → UI)

| Route | Focus |
|-------|--------|
| `/app/autodialer` | Real flow, dispositions, callbacks, permissions, help text |
| `/app/callbacks` | Full i18n, working buttons, lifecycle, notifications |
| `/app/leads` | Bulk CSV import, mapping, validation, large files, i18n |
| `/app/support` | Role access — platform admin should not use in-app support |
| `/app/agent` | Every button works, script during calls, role clarity |
| `/app/campaigns` | Purpose clear, info/help, actual features only |
| `/app/scripts` | Script in agent workspace, permissions, save |
| `/app/users` | Real CRUD, roles, no fake buttons |
| `/app/reports`, `/app/recordings`, `/app/numbers`, `/app/billing`, `/app/compliance` | i18n, ModuleInfo, real vs demo honest |
| `/platform` | Real platform admin (not demo-only) |
| `/health` | Accurate dependency status |

### Cross-cutting requirements

- **ModuleInfo** (ⓘ How it works) on all major modules — translated
- **No dead/fake buttons** — fix or remove
- **RBAC server-side** — not just hidden UI
- **i18n** — no raw keys, no hardcoded EN in user-facing UI
- **Notifications** — real toasts/center, not fake
- **Responsive** + basic accessibility
- **Permission matrix** derived from app architecture, not assumed

### Acceptance

Produce implementation report: files changed, fixes, remaining issues, unverified external deps.

---

## C. Platform Super Admin requirements (2026-08-31 session)

Super admin must control everything from **`/platform`**:

| Capability | Notes |
|------------|--------|
| Own profile | View/edit name, email; change password |
| Registration approval | New signups pending until approved; see all submitted business info |
| Reject registrations | With reason; user cannot log in |
| All clients/tenants | List, suspend/reactivate, create manually |
| All users | Edit email, name, role, active; **reset password** |
| View passwords | **Not possible** (bcrypt) — only **set new password** and show once |

### Implemented (2026-08-31)

- `RegistrationStatus` on User (pending/approved/rejected)
- Tenant signup → pending until platform admin approves
- API: `/platform/registrations`, `/platform/organizations`, `/platform/users`, `/platform/tenants`
- Platform console tabs: Approvals, Clients, All Users, My Profile
- Migration: `20260830230000_registration_approval`

### Deploy note

Run on production DB: `pnpm --filter @atlascall/api exec prisma migrate deploy`

---

## D. Current implementation status (summary)

| Area | Status |
|------|--------|
| Monorepo, auth JWT, Prisma, RBAC package | ✅ Real |
| Demo UI modules (campaigns, autodialer, etc.) | ⚠️ Mostly demo/simulated |
| Leads API + import | ✅ API exists; UI wired in live mode |
| Platform console | ✅ Real API (needs migration on prod) |
| Telephony / real calling | ❌ Mock only |
| Callbacks / campaigns API | ❌ No controllers yet |
| Full SPEC phases 5–26 | 🔶 Partial |

See `docs/PRODUCTION_AUDIT.md` and `docs/FEATURE_AUDIT.md` for gaps.

---

## E. User workflow preference (2026-08-31)

> "We gonna rebuild some modules if needed and add many new features but **first you should ask me before you start implementation**."

**Agent rule:** Before coding, present options and get explicit priority from user.

### User decisions (2026-08-31 session)

| Decision | Choice |
|----------|--------|
| First phase | GitHub research + extended catalog + missing features backlog |
| Support model | Both: public landing `#support` + in-app tenant messages → platform super admin |
| Agent scripts | **Option D** — personal script copy per agent/campaign; visible + editable during calls |
| Telephony | User will purchase VoIP later; mock/demo until credentials exist |
| Full rebuild | Approved in principle — **phase-by-phase** ("Start Phase N") before coding |

---

## F. Related docs

- [`SPEC.md`](../SPEC.md) — full product spec
- [`docs/GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md`](./GITHUB_RESEARCH_AND_IMPLEMENTATION_COMMAND.md) — **GitHub research + full audit command**
- [`docs/GITHUB_REFERENCES_EXTENDED.md`](./GITHUB_REFERENCES_EXTENDED.md) — **30+ repos catalog + patterns (2026-08-31)**
- [`docs/REFERENCE_MATRIX.md`](./REFERENCE_MATRIX.md) — module comparison matrix (v1)
- [`docs/REFERENCE_MATRIX_V2.md`](./REFERENCE_MATRIX_V2.md) — **deep research matrix (2026-08-31, 62 repos)**
- [`docs/ATLASCALL_MISSING_FEATURES.md`](./ATLASCALL_MISSING_FEATURES.md) — **missing features by module + top 50**
- [`docs/ATLASCALL_DO_NOT_BUILD.md`](./ATLASCALL_DO_NOT_BUILD.md) — **explicit anti-scope list**
- [`docs/ATLASCALL_PRODUCT_ROADMAP_RESEARCH.md`](./ATLASCALL_PRODUCT_ROADMAP_RESEARCH.md) — **Foundation→Enterprise blueprint**
- [`docs/ATLASCALL_DECISIONS_REQUIRED.md`](./ATLASCALL_DECISIONS_REQUIRED.md) — **18 human decision gates**
- [`docs/GITHUB_CODE_ADOPTION_MAP.md`](./GITHUB_CODE_ADOPTION_MAP.md) — **file-level repo → AtlasCall path map (copy/adapt)**
- [`docs/AI_HANDOFF.md`](./AI_HANDOFF.md) — handoff for next AI session
- [`docs/ROLES_AND_TENANCY.md`](./ROLES_AND_TENANCY.md) — RBAC model
- [`docs/FEATURE_AUDIT.md`](./FEATURE_AUDIT.md) — gap analysis vs SPEC
- [`docs/PRODUCTION_AUDIT.md`](./PRODUCTION_AUDIT.md) — production readiness audit
- [`docs/MODULES/`](./MODULES/) — per-module docs
