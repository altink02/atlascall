# Lessons From Other Platforms

Recurring problems from GitHub issues, forums, and security advisories across call-center and CRM platforms.

## Prevention principles for AtlasCall

1. **Permissions on every path** — list, filter, search, websocket, export, import, recording URL
2. **No silent import success** — always show created/updated/failed + error row download
3. **Callbacks as first-class workflow** — not buried in disposition side-effects
4. **Agent UX: push not poll** — realtime state, idempotent actions
5. **Media pipeline** — one internal format; transcode at edge
6. **Operability** — health checks for RTP, recording storage, permission drift

## Problem matrix

| Platform | Problem | Root cause | User impact | Prevention for AtlasCall |
|----------|---------|------------|-------------|-------------------------|
| VICIdial | Agent UI freezes | AJAX polling every 1s | Lost productivity, missed dispos | WebSocket/SSE push; debounced UI |
| VICIdial | Stale DISPO leads | Agent skips disposition | Wrong lead re-dialed | Lock next dial until dispo saved |
| VICIdial | Callbacks never fire | Timezone + hopper race | Broken follow-ups | Callback queue with blocked_reason |
| VICIdial | Duplicate calls | Hopper not deduped | Compliance risk | Idempotent dial + attempt ledger |
| GOautodial | Recording 403 | URL auth not in GUI layer | QA blocked | Signed URLs + RBAC on playback |
| GOautodial | Slow admin pages | Unindexed lead tables | Admin frustration | Pagination + indexed filters |
| OMniLeads | Supervision gaps | Agent offline not shown | Blind floor | Heartbeat + persistent roster |
| OMniLeads | Audio one-way | NAT/codec mismatch | Lost sales | STUN/TURN health + codec policy |
| OpDesk | Permission leaks on search | Search bypasses RBAC | Data exposure | Single permission filter layer |
| Issabel | Confusing module nav | PBX + CRM merged UX | Training cost | Role-specific nav (AtlasCall v3) |
| Wazo | WebRTC setup complexity | Multi-service config | Long onboarding | Guided telephony wizard |
| EspoCRM | Import "complete" 0 rows | Async job false positive | Empty CRM | Row-level validation preview |
| EspoCRM | Additive role leaks | Permission OR not AND | Over-privileged users | Effective-permissions preview |
| Twenty | Menu ignores permissions | UI gate missing | Unauthorized nav items | Central permission gate all surfaces |
| Chatwoot | Search bypasses custom roles | Filter not applied to search | Agent sees wrong inbox | Same RBAC on search API |
| Atomic CRM | Generic admin feel | CRUD template visible | Low trust | Custom ops-first layouts |
| Frappe CRM | Heavy forms | ERP-style density | Slow data entry | Table-first for high-frequency tasks |
| Aircall | Too many clicks post-call | Disposition secondary | Slower campaigns | Wrap-up panel + hotkeys (v3) |
| Five9 | Wallboard lag | Batch refresh | Late interventions | Sub-second agent state push |
| Talkdesk | Callback visibility poor | Buried in reports | Missed SLAs | Callbacks module + alerts |
| Stripe (SaaS) | Usage opaque | Meters not in tenant UI | Billing disputes | Usage bars on billing page |
| ProxRad | Impersonation unaudited | Missing audit log | Compliance risk | Audit tab + time-boxed sessions |

## Categories

- **Security:** permission leaks, recording URLs, impersonation audit
- **Audio:** codec, NAT, one-way audio
- **Calling:** stale dispo, duplicates, callback races
- **Data:** import false success, duplicate detection
- **Notifications:** callback alerts not delivered
- **Performance:** polling UI, unindexed lists
- **UX:** generic admin, confusing nav, too many clicks
