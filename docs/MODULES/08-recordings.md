# Recordings

## Purpose

The Recordings module is the QA and compliance archive for call audio. Supervisors and admins search recordings by agent, lead, or campaign; play back audio in-browser; review metadata (duration, disposition, retention date); and delete expired files. It supports quality assurance workflows and regulatory retention policies.

## Route path

`/app/recordings`

## Key files

| File | Role |
|------|------|
| `apps/web/src/app/app/recordings/page.tsx` | Server page wrapper |
| `apps/web/src/app/app/recordings/recordings-client.tsx` | Archive list, player, filters |
| `apps/web/src/app/app/recordings/recordings-archive.tsx` | Alternate archive view (if routed) |
| `apps/web/src/app/app/recordings/recordings.module.css` | Player, table, modal styles |
| `apps/web/src/demo/seed.ts` | `DEMO_RECORDINGS` |
| `apps/web/src/demo/recordings-store.ts` | localStorage persistence for demo recordings |

## Features

- Search by agent, lead, or campaign
- Campaign and date-range filters
- Summary stats (total recordings, duration, estimated storage)
- In-browser audio player with play/pause, seek, volume
- Recording detail panel (agent, lead, disposition, campaign)
- Retention expiry warnings (within 7 days)
- Download recording (demo: placeholder URL)
- Delete confirmation modal
- Expiring-soon badge

## Roles / permissions

| Role | Sidebar access | Permission |
|------|----------------|------------|
| `TENANT_ADMIN` | Yes | `ops.recordings.review` |
| `SUPERVISOR` | Yes | `ops.recordings.review` |
| `PLATFORM_SUPER_ADMIN` | Yes | `ops.recordings.review` |
| `AGENT` | No | — |

## Demo vs Real mode behavior

| Mode | Behavior |
|------|----------|
| **Demo** | Loads `DEMO_RECORDINGS`. New recordings from agent sessions can append via `recordings-store.ts` (localStorage). Play URLs are sample audio. |
| **Real** | `CallRecording` model in Prisma with org-scoped indexes. UI not yet fetching from API; retention policy described in Settings module. |

## Mobile responsiveness

- `recordings.module.css` stacks player above list on mobile.
- Table scrolls horizontally; player controls remain touch-friendly.
- Delete modal is full-width on small screens.

## Known limitations

- No waveform visualization or transcription.
- Bulk download/export not implemented.
- Real S3/storage URLs not integrated in UI.
- QA scoring (`ops.qa.score` permission) has no dedicated scoring UI here.

## API endpoints used

None in current UI. Backend `CallRecording` records indexed by `organizationId, createdAt` and `callId`.
