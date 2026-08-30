# Settings

## Purpose

Settings is a hub page that links tenant administrators to configuration sub-modules: phone numbers, billing, compliance, integrations, users, and recordings retention. It avoids duplicating those forms while providing a single entry point for org-wide configuration tasks.

## Route path

`/app/settings`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/settings/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/settings/settings-client.tsx` | Settings hub cards and retention panel |
| `apps/web/src/app/app/settings/settings.module.css` | Card grid layout |
| `apps/web/src/components/module-page.module.css` | Shared page hero and panel |

## Features

- Navigation cards to Numbers, Billing, Compliance, Integrations, Users, Recordings
- Recording retention policy summary panel
- Localized titles and descriptions via i18n dictionary

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| All authenticated roles | **Not in sidebar nav** — direct URL only | — |
| Intended audience | `TENANT_ADMIN` | `tenant.settings.manage` |

No server-side redirect guard on the page today; any role with the URL can view the hub.

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Cards link to modules using demo/static data. Retention text is informational. |
| **Real** | Same hub links; downstream modules use API where wired (Users, Numbers, Integrations). |

## Mobile responsiveness

- `settings.module.css` single-column card grid below 640px.
- Cards remain full-width tap targets.

## Known limitations

- Not listed in `navForRole()` — discoverability depends on bookmarks or external links.
- No org profile edit (name, timezone, locale) on this page.
- Retention policy is display-only; changes require admin/API action.
- No role guard redirect for non-admin users.

## API endpoints used

None directly. Linked modules use their own endpoints.
