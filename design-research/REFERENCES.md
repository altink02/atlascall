# AtlasCall Design Research — References

**Date:** 2026-08-31  
**Scope:** UI/UX research for professional call-center SaaS redesign (demo only)

---

## Open-source call center

| Project | Area studied | Good | Bad | Learn | Avoid |
|---------|--------------|------|-----|-------|-------|
| **OMniLeads** | Agent panel, campaign config | Real dialer states, supervisor metrics | Dated Bootstrap look, dense tables without hierarchy | Campaign ↔ agent binding, disposition flow | Visual clutter, icon overload |
| **GOautodial / VICIdial** | Admin, lists, hopper | Battle-tested workflows, list loading | 2000s UI, overwhelming menus | Hopper queue concept, lead recycling | Copying legacy layout |
| **OpDesk** | Modern React attempt | Lighter stack | Incomplete polish | Component modularity | Half-finished patterns |
| **Issabel Call Center** | PBX integration UI | Telephony status visibility | Admin-first, not agent-first | Health indicators | Generic admin theme |
| **Wazo UI** | Unified comms shell | Clean section grouping | Not sales-focused | Service status patterns | Over-engineered nav |
| **FreePBX / Kazoo** | Config panels | Progressive disclosure in advanced settings | Not a CRM; config-heavy | Settings vs operations split | Exposing SIP details to agents |

## Open-source CRM / business

| Project | Area studied | Good | Bad | Learn | Avoid |
|---------|--------------|------|-----|-------|-------|
| **Twenty** | Sidebar, Cmd+K, record views | Modern SaaS feel, folder nav, command palette | Not telephony-native | Navigation groups, quick actions | CRM-only IA without calling |
| **EspoCRM** | Entity lists, detail panels | Flexible layouts | Visual age | Field grids on records | Default theme |
| **Atomic CRM** | React admin patterns | shadcn-like consistency | Small scope | Table + filter toolbar | Generic startup look |
| **Frappe CRM** | Pipeline, assignments | Clear ownership | Heavy framework chrome | Lead owner column | ERP visual weight |
| **Chatwoot** | Inbox, conversations | Thread UI, status badges | Support-only | Ticket thread pattern | Mislabeling as full support product |
| **React Admin / Refine** | Data tables, RBAC | Predictable CRUD | Generic | List/show/edit patterns | Template appearance |

## Commercial products (pattern study, no copy)

| Product | Area studied | Good | Bad | Learn | Avoid |
|---------|--------------|------|-----|-------|-------|
| **Kavkom** | Admin gear menu, CRUD permissions, live stats | Role groups, France market fit | Can feel crowded | Authorization matrix UX | Cloning layout |
| **Aircall** | Agent workspace, power dialer, live feed | Focused calling UX, fewer clicks | Less campaign depth | Inbox-style call history | Splitting admin across too many apps |
| **Dialpad** | Supervisor wallboard, in-call tools | Real-time coaching UI | Unified comms ≠ outbound sales | Status duration chips | AI-first visual noise |
| **Five9 / Talkdesk / Genesys** | Enterprise supervisor | Wallboards, adherence | Complexity, cost feel | Team KPI tiles | Enterprise bloat in SMB product |
| **Linear / Stripe / Vercel** | Typography, spacing, trust | Calm hierarchy, precise spacing | Not call-center | Spacing scale, muted chrome | Developer-tool minimalism for agents |
| **HubSpot / Salesforce** | Pipeline, bulk actions | Familiar CRM mental model | Heavy | Lead table conventions | Infinite configuration upfront |

---

## GitHub search themes explored

- call center dashboard / agent UI / supervisor dashboard
- predictive dialer UI / WebRTC softphone UI
- React CRM dashboard / RBAC admin / notification center UI
- bulk import wizard / lead management UI

**Finding:** Mature OSS call-center UIs skew legacy; modern quality comes from CRM SaaS (Twenty, React Admin) + commercial telephony (Aircall) combined with outbound-specific workflows (VICIdial hopper, Kavkom permissions).
