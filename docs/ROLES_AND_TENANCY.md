# Roles & multi-tenant access

**Sources reviewed:** CallCentr8 (4-level access), AnrizVoIP multi-tenant hierarchy, OpDesk (Admin/Supervisor/Agent), Comcent CE (super-admin setup), callcenter-crm (operator+admin), Callytics (live ops + recordings).

## Hierarchy (AtlasCall)

```
PLATFORM_SUPER_ADMIN  ← you (tinikneyy / AtlasCall operator)
        │
        ├── creates TENANT (call-center company accounts)
        │     assigns plan, DIDs, feature flags
        │
        └── TENANT_ADMIN  ← call-center owner/manager
                ├── SUPERVISOR
                └── AGENT (workers)
```

| Role | Sees | Can do |
| --- | --- | --- |
| **Platform Super Admin** | All tenants, global numbers, billing, system health | Create/suspend tenants, assign plans/DIDs, global integrations, cross-tenant reports |
| **Tenant Admin** | Only their org | Manage users, campaigns, leads, numbers assigned to org, billing for org, recordings of their agents |
| **Supervisor** | Their team | Live wallboard, listen/review recordings, QA scores, pause agents (no SIP secrets) |
| **Agent** | Own work | Agent desktop, autodialer queue, own callbacks, own stats (no admin settings) |

## Hard rules

1. Every business row carries `organizationId` (except platform-global tables).
2. Platform Super Admin uses a separate console (`/platform`) — not mixed with tenant chrome.
3. Agents never bypass compliance or see other tenants.
4. Recordings: stored encrypted-at-rest path; access audited; tenant-scoped; retention policy.

## Demo mode

Cookie `atlascall_role` switches the demo persona so you can preview each access level without real auth yet. Real sessions arrive with Phase 4 auth.
