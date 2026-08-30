# Leads

## Purpose

The Leads module is the CRM-style contact list for outbound campaigns. Agents and supervisors search, filter, and inspect leads; admins import CSV files with column mapping, add individual leads, and bulk-select records. It is the source of truth for phone numbers, statuses, and callback scheduling inputs.

## Route path

`/app/leads`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/leads/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/leads/leads-client.tsx` | Leads table, import wizard, add form |
| `apps/web/src/app/app/leads/leads.module.css` | Table, modal, and import step styles |
| `apps/web/src/demo/seed.ts` | `DEMO_LEADS`, `DemoLead` type |

## Features

- Searchable, filterable leads table (name, company, phone, status, priority)
- Status and priority badges
- Bulk row selection
- Four-step CSV import wizard (upload → map columns → preview → progress)
- Manual add-lead form with validation
- Lead detail side panel
- Status filter dropdown
- Duplicate/error counts on import (simulated in demo)

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `tenant.leads.manage` |
| `SUPERVISOR` | Yes | `tenant.leads.manage` |
| `AGENT` | Yes | Read-only in practice (no manage permission) |
| `PLATFORM_SUPER_ADMIN` | No | Cross-tenant via API only |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Loads `DEMO_LEADS` from seed. Import and add-lead update local React state only; changes lost on refresh. |
| **Real** | API endpoints available for full CRUD and CSV import. UI is not yet switched to fetch from `/leads`; still uses demo seed today. |

## Mobile responsiveness

- `leads.module.css` converts table to card rows below 640px.
- Import wizard steps stack vertically; file picker remains native.
- Modals use full-viewport height on small screens.

## Known limitations

- Demo mode mutations are ephemeral (in-memory only).
- Real-mode API integration pending in `leads-client.tsx`.
- No server-side pagination in UI (all leads loaded at once).
- Soft-delete and normalized phone indexes exist in DB but not surfaced in UI.

## API endpoints used

Backend (available; UI not fully wired):

- `GET /leads` — list with filters
- `GET /leads/:id` — single lead
- `GET /leads/:id/history` — call/activity history
- `POST /leads` — create
- `PUT /leads/:id` — update
- `DELETE /leads/:id` — soft delete
- `POST /leads/:id/notes` — add note
- `POST /leads/import` — CSV import job
- `GET /leads/import/:jobId` — import status
