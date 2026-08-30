# Platform Console

## Purpose

The Platform Console is the multi-tenant administration surface for AtlasCall platform operators. Platform super-admins create new tenant organizations, assign initial plans, view tenant status (active, trialing, suspended), and monitor agent counts across the SaaS estate.

## Route path

`/platform`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/platform/page.tsx` | Server page wrapper |
| `apps/web/src/app/platform/platform-console.tsx` | Tenant list and create form |
| `apps/web/src/app/app/app.module.css` | Shared panel and form grid styles |
| `packages/rbac/src/index.ts` | `DEMO_TENANTS`, platform nav |

## Features

- Platform operator banner
- Create tenant form (name, slug, plan, admin email)
- Tenant table (name, slug, plan, agents, status)
- Optimistic tenant creation with transition state
- Status labels (active, trialing, suspended)
- Success note after tenant creation

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `PLATFORM_SUPER_ADMIN` | Yes (`platform` nav item) | `platform.tenants.manage` |
| All tenant roles | No | Redirect or no nav link |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Initializes from `DEMO_TENANTS`. New tenants added to local React state only. Role switcher limited to `TENANT_ADMIN`, `SUPERVISOR`, `AGENT` in production demo. |
| **Real** | Platform super-admin authenticates via JWT. Tenant provisioning API not yet wired; form is optimistic UI only. |

## Mobile responsiveness

- Form grid from `app.module.css` stacks to single column on narrow viewports.
- Tenant table scrolls horizontally.

## Known limitations

- Created tenants are not persisted to database.
- No suspend/reactivate/delete tenant actions.
- Admin invite email on create is display-only.
- Cross-tenant impersonation ("login as tenant") not implemented.

## API endpoints used

None in current UI. Planned:

- Organization CRUD via platform admin API
- `platform.tenants.manage` permission enforcement on backend
