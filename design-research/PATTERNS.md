# AtlasCall — UX/UI Patterns to Adopt

## Navigation

- **Grouped sidebar** with 4–6 sections max (Calling, Data, Sales, Quality, Team, System)
- **Role-filtered items** — agents see 5–7 links, not 20
- **Collapsible sidebar** at 64px icon-only for agent desk focus mode
- **Breadcrumbs** on deep pages (Campaign → Edit → Leads)
- **Cmd+K command palette** for power users (jump to lead, start dial, open callbacks)

## Agent / calling

- **Persistent call bar** — state, timer, campaign, primary hangup always visible
- **3-zone desk:** Lead context | Script | Disposition + notes (desktop)
- **Call state strip:** Ready → Dialing → Ringing → Connected → Wrap-up (color + label, not animation toys)
- **One obvious primary action** per state (Dial / Hang up / Save disposition)
- **Mobile:** stacked cards, 48px touch targets, call bar pinned bottom

## Supervisor

- **Live wallboard** — agent tiles with status + duration + current lead
- **Queue metrics row** — waiting, longest wait, abandoned (numbers first, charts second)
- **Drill-down** from tile to agent detail, not modal maze

## Admin / data

- **Toolbar pattern:** search left, filters center, primary action right
- **Tables:** 44px rows, sticky header, mono for phone/ID, status pills right-aligned
- **Bulk bar** appears on selection — contextual, dismissible
- **Import wizard:** stepper with honest counts (no fake 85% validation)

## Forms & feedback

- **Input height 36px**, label above, helper below
- **Toasts** top-right, 4s auto-dismiss, success/error distinct but muted
- **Empty states:** one sentence + one action (Import leads / Create campaign)
- **Skeleton loaders** on tables, not spinners alone

## Visual language

- **Dark sidebar + light content** OR full dark — pick one; demo uses dark chrome + dark content for ops focus
- **Single accent** (blue #4F7CFF), semantic greens/ambers/reds for status only
- **Radius 6px** default; 10px cards; no 24px pill buttons
- **Typography:** Inter, 13px body, 11px labels uppercase tracking, tabular nums for KPIs
- **No emoji** in navigation or primary UI

## i18n

- Flexible button min-width, truncate with tooltip for FR/SQ long strings
- Sidebar labels allow wrap at 2 lines in collapsed-to-expanded transition
- Date/number locale formatting hooks

## Accessibility

- Focus ring 2px accent offset
- All icon buttons `aria-label`
- Table headers scope="col"
- Skip link to main content
