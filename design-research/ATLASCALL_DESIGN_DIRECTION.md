# AtlasCall — Design Direction (Demo v2)

**Status:** Design prototype only — `design-preview/`  
**Production code:** Untouched

## Product personality

- **Trustworthy operations tool** for 8-hour agent shifts
- **Calm, dense, precise** — not flashy
- **Outbound-first** — campaigns and queue visible everywhere relevant
- **France compliance aware** — suppression/consent visible before dial

## Design system summary

| Token | Value |
|-------|-------|
| Font | Inter 400/500/600 |
| Mono | JetBrains Mono (phones, timers, IDs) |
| Sidebar bg | `#0A0D12` |
| Surface | `#12161D` |
| Elevated | `#181D26` |
| Border | `rgba(255,255,255,0.06)` |
| Text | `#E8EAED` / muted `#8B95A5` / faint `#5C6574` |
| Accent | `#4F7CFF` |
| Success / Warning / Danger | `#22C55E` / `#F59E0B` / `#EF4444` |
| Radius sm/md/lg | 6px / 10px / 14px |
| Row height | 44px tables, 36px inputs |
| Shadow | Modals/dropdowns only |

## Information architecture (by role)

### Tenant Admin
HOME → Dashboard  
CALLING → (Live, Agent preview)  
DATA → Leads, Campaigns  
SALES → Sales, Reports  
CONTENT → Scripts  
QUALITY → Recordings, Compliance  
TEAM → Users  
TELEPHONY → Numbers  
BILLING → Subscription  
SYSTEM → Integrations, Status, Settings, Support

### Supervisor
Dashboard, Live, Leads, Campaigns, Callbacks, Recordings, Reports, Agent (coach), Support

### Agent
Agent, Autodialer, Callbacks, Leads (read), Support, Status

### Platform Super Admin
Platform overview, Approvals, Clients, All users, Profile (separate tree)

## Module design notes

- **Agent:** 3-column desk; call state primary; script scroll independent
- **Autodialer:** Queue list + active call + mode selector (manual/preview/progressive)
- **Callbacks:** Tabbed Due now / Upcoming / Missed / Completed
- **Leads:** CRM toolbar; import 4-step modal route; bulk bar
- **Campaigns:** Row actions contextual to state (draft vs running)
- **Scripts:** List + editor split; publish toggle
- **Sales:** Pipeline kanban simplified + table toggle
- **Reports:** Question-led report cards, not decorative charts
- **Notifications:** Right drawer + full page history
- **Support:** Ticket thread (tenant → platform) — matches current product, not invented Zendesk clone
- **Login:** Split panel brand + form; pending approval state

## Responsive

- **≥1280px:** Full layouts
- **768–1279px:** Collapsed sidebar, stacked agent columns
- **<768px:** Bottom nav for agent; hamburger admin; tables horizontal scroll

## Deliberately not changed (product logic)

- Telephony mock until carrier keys
- RBAC permission names (aligned with `@atlascall/rbac`)
- Support = tenant messages to platform admin
- Agent script = personal copy per campaign (Option D)

## Requires user approval before production

- Full dark theme vs light content area
- Accent color final (#4F7CFF vs brand alternative)
- Sidebar grouping labels (EN only in demo until approved)
- Sales kanban vs table default view
- Platform console visual merge with tenant shell
