# Authentication

## Purpose

Authentication covers how users enter AtlasCall: marketing-site demo access, email/password login, organization signup, session cookies, and logout. The web app supports two modes — **demo** (cookie-based role simulation) and **real** (JWT access/refresh tokens against the NestJS API) — with mode stored in `atlascall_auth_mode` cookie.

## Route paths

| Path | Purpose |
|------|---------|
| `/login` | Email/password login |
| `/signup` | New organization registration |
| `/api/demo/enter` | Enter demo mode (GET redirect or POST JSON) |
| `/api/auth/login` | Web login proxy → sets JWT cookies |
| `/api/auth/register` | Web signup proxy |
| `/api/auth/logout` | Clears session cookies |
| `/api/role` | Demo role switcher (POST) |

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/login/page.tsx` | Login page |
| `apps/web/src/app/login/auth-form.tsx` | Login form client component |
| `apps/web/src/app/signup/page.tsx` | Signup page |
| `apps/web/src/app/signup/signup-form.tsx` | Signup form |
| `apps/web/src/app/api/auth/login/route.ts` | Login cookie handler |
| `apps/web/src/app/api/auth/register/route.ts` | Register proxy |
| `apps/web/src/app/api/auth/logout/route.ts` | Logout handler |
| `apps/web/src/app/api/demo/enter/route.ts` | Demo mode entry |
| `apps/web/src/app/api/role/route.ts` | Role cookie switcher |
| `apps/web/src/auth/get-auth-context.ts` | Server auth resolution |
| `apps/web/src/auth/session-config.ts` | Cookie names and options |
| `apps/web/src/auth/role-config.ts` | Demo roles and defaults |
| `apps/web/src/components/role-switcher.tsx` | Demo "View as" UI |
| `apps/web/src/components/app-shell-layout.tsx` | Logout button (real mode) |

## Features

- Email/password login with error handling and session-expired message
- "Enter demo" shortcut from login/signup (no credentials)
- Organization signup with plan query param (`?plan=growth`)
- HttpOnly-style secure cookies for tokens (via `COOKIE_OPTS`)
- Demo role switcher (`TENANT_ADMIN`, `SUPERVISOR`, `AGENT`)
- Auto-redirect to `/login?expired=1` when JWT invalid
- Logout clears access, refresh, and auth mode cookies
- i18n support (EN, FR, SQ) on auth pages

## Roles / permissions

Authentication is pre-role. After login:

| Mode | Role source |
|------|-------------|
| Demo | `atlascall_role` cookie (default `TENANT_ADMIN`) |
| Real | JWT `GET /auth/me` → `user.role` from database |

Production demo restricts role switcher to `DEMO_ROLES` only.

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | `/api/demo/enter` sets `auth_mode=demo` and `role=TENANT_ADMIN`. No API token. Role switcher visible in app shell. Access/refresh cookies deleted. |
| **Real** | Login sets `auth_mode=real`, stores JWT in cookies (8h access, 7d refresh). Role from API. Role cookie deleted. Invalid token → redirect login. |

## Mobile responsiveness

- Auth pages use `apps/web/src/app/page.module.css` marketing layout.
- Form inputs full-width; breakpoints at 900px and 600px.
- Language switcher in top bar.

## Known limitations

- No OAuth/SSO (Google, Microsoft) yet.
- No MFA enforcement.
- Refresh token rotation not exposed in web UI (API supports `POST /auth/refresh`).
- Password reset / forgot-password flow not implemented.
- `PLATFORM_SUPER_ADMIN` cannot be selected in demo role switcher.

## API endpoints used

Web → API proxy:

- `POST /auth/login` — `{ email, password }` → `{ accessToken, refreshToken }`
- `POST /auth/register` — org + admin user creation
- `POST /auth/logout` — invalidate refresh token
- `POST /auth/refresh` — token rotation (API only)
- `GET /auth/me` — current user profile
- `POST /auth/change-password` — password change (API only)

Web-only:

- `GET|POST /api/demo/enter`
- `POST /api/role` — `{ role }` (demo mode only)
