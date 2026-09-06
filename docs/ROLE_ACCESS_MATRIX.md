# AtlasCall role access matrix

Date: 2026-09-05  
Sources: [VICIdial user levels](https://vicifast.com/blog/vicidial-user-levels-explained), [VICIdial roles guide](https://vicigeek.com/guides/vicidial-user-roles-permissions/), OpDesk-style ops/supervisor split.

## Mapping

| AtlasCall role | VICIdial approx | Job |
|----------------|-----------------|-----|
| `AGENT` | Level 1 | Take / place calls, dispositions, own callbacks |
| `SUPERVISOR` | Level 7 | Live wall, QA/recordings, reports, coach agents |
| `TENANT_ADMIN` | Level 8 | Full call-center admin for one org |
| `PLATFORM_SUPER_ADMIN` | Level 9 | Multi-tenant platform owner |

| `VIEWER` | Reports-only | Live wall, calls, recordings, reports, billing view (read) |

## Automated tests

- `packages/rbac/src/role-matrix.test.ts` — full role × permission allow/deny + critical API policies
- `apps/api/src/auth/permissions.guard.test.ts` — Nest PermissionsGuard + API key write scope
- `apps/api/src/common/org-scope.test.ts` — cross-tenant IDOR blocks

## What each role may do

### Agent
- Agent desktop (queue dial + manual dial pad)
- Autodialer queue
- Own callbacks + working leads
- Support ticket / status

**Must not:** live wall, recordings, reports, users, billing, DIDs, compliance, campaigns admin.

### Supervisor
- Live ops wall
- Recordings + QA score
- Tenant reports
- Leads / callbacks
- Agent desktop + autodialer (coaching / fill-in)
- View campaigns + scripts

**Must not:** user/seat admin, billing, DID assignment, compliance settings, platform console.

### Tenant admin (call-center admin)
- Everything supervisor can, plus users, campaigns, scripts, sales, numbers, billing view, compliance

**Must not:** create other tenants or edit platform integrations.

### Platform super admin
- Tenants, plans, global numbers, integrations, cross-tenant reports
- Can open ops views for support

**Must not:** clutter day-to-day agent nav (no agent desktop in sidebar by design).

## Seeded demo logins

See `apps/api/src/seed/database-seed.ts` (override with `SEED_*_PASSWORD` env in production).

| Role | Email | Password |
|------|-------|----------|
| Platform super admin | `admin@atlascall.io` | `AtlasAdmin2026!` |
| Platform (local alias) | `admin@atlascall.local` | `AtlasAdmin2026!` |
| Tenant admin | `tenant@demo-atlascall.io` | `TenantAdmin2026!` |
| Supervisor | `supervisor@demo-atlascall.io` | `Supervisor2026!` |
| Agent | `agent@demo-atlascall.io` | `AgentUser2026!` |

Same passwords apply to the `.local` email aliases.
