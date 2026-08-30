# Users

## Purpose

The Users module manages call-center team members: list agents, supervisors, and admins; filter by role; invite new users with email and password; and view online/invited status. It is the tenant-scoped identity management surface for organizations using real authentication.

## Route path

`/app/users`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/users/page.tsx` | Server page (passes `authMode`) |
| `apps/web/src/app/app/users/users-client.tsx` | User list, invite form, role filter |
| `apps/web/src/app/app/users/users.module.css` | Table, badges, form layout |
| `apps/web/src/demo/seed.ts` | `DEMO_USERS` |
| `packages/rbac/src/index.ts` | `ROLE_LABELS`, role types |

## Features

- User table with name, email, role badge, status (active, invited, offline)
- Role filter tabs (All, Tenant Admin, Supervisor, Agent)
- Invite user form (name, email, password, role)
- Role color coding
- Loading and error states for API fetch
- Stats row (total, active, invited)

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `tenant.users.manage` |
| `PLATFORM_SUPER_ADMIN` | No (uses Platform console) | `tenant.users.manage` |
| `SUPERVISOR` | No | — |
| `AGENT` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Loads `DEMO_USERS`. Invite adds rows to local React state; no password required. |
| **Real** | Fetches `GET /api/proxy/users` with JWT. Invite posts to `POST /api/proxy/users` with min 8-char password. Errors if API unreachable. |

## Mobile responsiveness

- `users.module.css` breakpoints at 960px and 640px.
- Table converts to stacked cards on mobile.
- Invite form fields stack vertically.

## Known limitations

- No edit, deactivate, or reset-password UI.
- Demo invites do not send email.
- Platform super-admin cannot manage users across tenants from this page.
- `PATCH /users/:id` API exists but UI does not call it.

## API endpoints used

Via `/api/proxy` (requires `tenant.users.manage`):

- `GET /users` — list org users
- `POST /users` — create user `{ name, email, password, role }`
- `PATCH /users/:id` — update user (API only, not in UI)

Direct API (server-side auth):

- `POST /auth/register` — org signup (Signup flow, not this module)
