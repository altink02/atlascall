# Problems Found in Current AtlasCall UI (Pre-Redesign)

From QA audit + design research — informs demo v2 fixes.

| Area | Problem | Demo v2 approach |
|------|---------|------------------|
| Visual tone | Emoji nav, bright pills, inconsistent spacing | Stroke icons, 6px radius, dark console |
| Agent desk | Stats panel used static demo constants | Live-bound stats layout |
| Autodialer | Mode chips non-functional; empty queue in live | Visible queue + state machine |
| Leads | Dead bulk/row buttons; hardcoded EN modal | Wired actions or disabled honestly |
| Campaigns | Edit/archive local-only | Clear state + contextual actions |
| Reports | 6/8 cards "coming soon" | Question-led report cards |
| ModuleInfo | Missing on support, users, billing | Present on all major modules in demo |
| RBAC | UI-only hiding on many routes | Role switcher + route guards in demo |
| i18n | Hardcoded strings in modals, ROLE_LABELS English | EN/FR/SQ toggle on nav labels |
| Support | Unclear purpose in old UI | Tenant → platform tickets (product-accurate) |
| Notifications | Fake or missing | Drawer + full page |
| Navigation | Flat long list for all roles | Grouped IA by workflow |
| Mobile | Desktop-only layouts | Responsive breakpoints in CSS |
| Login | Mixed with demo cookie flow | Dedicated auth screens in demo |

**Production code was not modified** — these issues document why the redesign exists.
