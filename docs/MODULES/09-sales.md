# Sales Pipeline

## Purpose

The Sales module tracks revenue opportunities from outbound calls through a visual pipeline. Tenant admins monitor deal stages (new → won/lost), pipeline value, average deal size, and product catalog with commission rates. It connects telephony activity to commercial outcomes for management reporting.

## Route path

`/app/sales`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/sales/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/sales/sales-client.tsx` | Kanban pipeline and product catalog |
| `apps/web/src/app/app/sales/sales.module.css` | Pipeline columns and header |
| `apps/web/src/app/app/sales/sales-client.module.css` | Deal cards and drag targets |

## Features

- Pipeline Kanban board (new, contacted, qualified, interested, appointment, proposal, won, lost)
- Drag-and-drop deal cards between stages (console-log only in demo)
- Summary KPIs: pipeline value, won revenue, open deals, avg deal size
- Deal cards with lead name, agent, product, amount, probability
- Product catalog table (SKU, price, commission %, active deals)
- "New Sale" and "Add Product" action buttons (UI placeholders)

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | — (no dedicated sales permission; admin-only nav item) |
| `SUPERVISOR` | No | — |
| `AGENT` | No | — |
| `PLATFORM_SUPER_ADMIN` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Static `DEMO_SALES` and `PRODUCTS` arrays. Drag-and-drop logs to console; no persistence. |
| **Real** | No sales API endpoints yet. Would integrate with CRM integrations (HubSpot, etc.) via Integrations module. |

## Mobile responsiveness

- `sales.module.css` breakpoints at 1200px, 960px, 640px, and 400px.
- Kanban columns scroll horizontally on tablet; stack vertically on phone.
- KPI header wraps to two rows.

## Known limitations

- Drag-and-drop does not persist stage changes.
- No link from Agent Desktop disposition to auto-create sales records.
- Commission calculations are display-only.
- Multi-currency support limited to demo EUR values.

## API endpoints used

None.
