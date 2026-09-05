# Platform Super Admin — Research & UI Scope

**Not product implementation** — design direction for AtlasCall `/platform` control plane.

## Mature SaaS control plane modules (from ProxRad, Laravel SaaS, Stripe, Kavkom)

| Module | Capabilities to surface in UI |
|--------|------------------------------|
| **Approvals** | Pending registrations, diff of submitted org data, approve/reject + reason |
| **Tenants** | List, create, suspend, reactivate, plan, agent count, MRR, last activity |
| **Users (cross-tenant)** | Search email, edit role, reset password (show once), deactivate |
| **Billing (global)** | Failed payments, trials expiring, plan distribution |
| **System health** | DB, Redis, telephony, workers — cluster-wide |
| **Audit log** | Who did what, when, on which tenant (append-only view) |
| **Impersonation** | Support login as tenant admin — time-boxed, logged |
| **Integrations** | Global telephony provider status (not tenant keys) |
| **Support inbox** | Cross-tenant ticket queue (platform replies) |

## AtlasCall already decided (product)

- Registration pending until platform admin approves
- Password reset only (never view passwords)
- Platform admin does NOT use in-app tenant support

## Demo v3 platform shell

- **Separate visual identity:** darker accent border, "Platform" badge, no tenant org name
- **Tabs:** Overview · Approvals · Clients · Users · Billing · Audit · Health · Support
- **Overview:** pending count, active tenants, trials, system status summary
- **Audit placeholder:** table with action, actor, tenant, timestamp

## Product decisions still requiring user (NOT design)

- Impersonation allowed yes/no
- Self-serve tenant delete vs soft suspend only
- Cross-tenant billing in v1 or later
