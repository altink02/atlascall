# Missing Features Analysis v3

Features evaluated — **needed?** for AtlasCall outbound call-center.

## High priority (build in product phases)

- Agent presence (Ready / On call / ACW / Break / Offline)
- Wrap-up timer + disposition required before next dial
- Lead activity timeline (calls, notes, callbacks, dispositions)
- Callback pipeline with blocked_reason visibility
- Supervisor live wallboard + queue KPIs
- Import validation preview + row-level errors
- Hopper/queue visibility in autodialer
- Recording signed URLs + RBAC playback
- Effective permissions preview for admins
- Compliance time windows (France)

## Medium priority

- Listen / whisper / barge (requires telephony)
- Pause reason codes
- Blended inbound/outbound desktop
- Channel-aware recording format
- Usage meters on billing
- Campaign templates / clone
- Saved lead filters / segments
- Audit log UI (tenant + platform)

## Low priority / defer

- Predictive dialer (regulatory + complexity)
- IVR visual builder
- Native mobile apps (PWA first)
- AI disposition suggestion
- Engaged disposition forms (OMniLeads-style)
- CRM bidirectional sync (adapter phase)

## Should NOT build

- VICIdial as required core (AGPL embed)
- Public ticket portal like Zendesk (product = tenant→platform only)
- Fake features in UI without backend (demo must label mock honestly)
