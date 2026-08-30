# Scripts

## Purpose

The Scripts module lets supervisors and tenant admins create, version, and manage call scripts used during outbound conversations. Scripts support variable placeholders (`{{firstName}}`, `{{company}}`, etc.), categories, active/inactive status, and a preview/editor panel. Scripts feed the Agent Desktop script panel at runtime.

## Route path

`/app/scripts`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/scripts/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/scripts/scripts-client.tsx` | Script list, editor, create flow |
| `apps/web/src/app/app/scripts/scripts.module.css` | Split-pane editor layout |
| `apps/web/src/components/script-panel.tsx` | Runtime script renderer (Agent Desktop) |

## Features

- Script list with search and category filter
- Categories: Sales, Support, Survey, Appointment, Follow-up, General
- Create / edit script modal with name, description, content, category
- Version number display and active toggle
- Split-pane editor with live preview
- Variable hint panel (`{{firstName}}`, `{{agentName}}`, etc.)
- Save status indicator (idle / saving / saved)
- Duplicate and delete actions

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | — (admin nav item) |
| `SUPERVISOR` | Yes | — |
| `AGENT` | No | — |
| `PLATFORM_SUPER_ADMIN` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | `DEMO_SCRIPTS` seed data. Create/edit/update local React state; saved indicator is simulated timeout. |
| **Real** | No scripts API endpoint yet. Agent Desktop uses separate static data from `@/demo/agent-data`. |

## Mobile responsiveness

- `scripts.module.css` breakpoints at 960px and 640px.
- Editor split-pane collapses to tabbed list/detail on tablet.
- Full-screen editor overlay on phone.

## Known limitations

- Scripts not linked to campaigns in UI.
- No rich-text or branching logic (if/else sections).
- Changes do not propagate to Agent Desktop automatically.
- No approval workflow for script updates.

## API endpoints used

None.
