# AtlasCall Design Research (2026-08-31)

Reference platforms studied for this preview — patterns only, no code copied.

## Kavkom (primary competitor reference)

- **Admin access:** Gear icon → Advanced settings (users, groups, API, integrations)
- **Authorization model:** CRUD per module (Create / Read / Update / Delete) per user group
- **Supervision:** Live wallboard, call statistics, filters by line/campaign/agent
- **Role-based UI:** Tabs and menus hidden per role in user settings
- **Tone:** Business telephony CRM — functional, not playful

## Enterprise SaaS patterns (Nexora, Saaslu, Elite CRM)

- **Dark console sidebar** — persistent nav, light content area or full dark
- **Typography:** Inter / Geist, tabular nums for KPIs, mono for phones/IDs
- **Density:** Data tables over cards; KPI row at top; minimal decoration
- **Accent:** Single brand color (indigo/blue), semantic greens/ambers/reds for status only
- **No emoji nav**, no oversized rounded pills, no gradient hero banners in app chrome

## Design decisions for AtlasCall preview

| Element | Choice | Why |
|---------|--------|-----|
| Sidebar | `#0c0f14` dark console | Reduces eye strain; reads as ops tool |
| Accent | `#4f7cff` blue | Trust + telecom; not startup-purple cliché |
| Icons | Stroke SVG, 1.75px | Professional, scales cleanly |
| Tables | Uppercase column headers, subtle hover | Enterprise CRM standard |
| Agent desk | Split: lead + disposition left, script right | Kavkom + dialer best practice |
| Platform admin | Separate nav tree, approval cards | Clear tenant vs platform boundary |
| Status | Pill badges, muted semantic colors | Scannable without shouting |

## Screens in preview

1. **Dashboard** — KPI grid + campaign/lead tables
2. **Live wallboard** — Agent tiles with status
3. **Agent desk** — Call bar, lead fields, script panel, dispositions
4. **Leads / Campaigns** — Toolbar + dense tables
5. **Compliance / Team / Billing** — Module-specific layouts
6. **Platform console** — Approvals + tenant list

## Next step (after your approval)

Apply this system to `apps/web` incrementally — tokens, sidebar, tables, agent layout — without rebuilding backend.
