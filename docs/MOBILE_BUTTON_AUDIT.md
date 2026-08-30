# AtlasCall — Mobile & Button Audit Checklist

Use this list when testing every module on **375px** (iPhone), **768px** (tablet), and **desktop**.  
Tap targets should be **≥ 44px** height. No horizontal page scroll unless inside a table scroll area.

Legend: `[ ]` = verify on mobile + visual polish

---

## App shell (all `/app/*` routes)

| Button / control | Location | Class / note |
|------------------|----------|--------------|
| [ ] Menu toggle | Header (mobile) | `app-shell.menuBtn` |
| [ ] Backdrop close | Overlay | `app-shell.backdrop` |
| [ ] Nav links | Sidebar drawer | Each module route |
| [ ] Role switcher | Sidebar footer | `role-switcher.select` |
| [ ] Language switcher | Sidebar footer | `language-switcher.select` |
| [ ] Brand link | Sidebar top | `app-shell.brand` |

---

## `/` Landing

| Button | Label / action |
|--------|----------------|
| [ ] Primary CTA | Open app → `/app` |
| [ ] Ghost CTA | Features anchor |
| [ ] Nav login / signup | Top nav |
| [ ] Plan buttons | Starter / Growth / Scale |

---

## `/app` Dashboard

| Button | Action |
|--------|--------|
| [ ] Chart tabs | Calls / Conversions (if present) |
| [ ] Quick links | Module cards |

---

## `/app/autodialer`

| Button | Action |
|--------|--------|
| [ ] Start / Connect | Main dial action |
| [ ] Hang up | End call |
| [ ] Disposition grid | Answered, No answer, Busy, DNC, Callback, Voicemail |
| [ ] Queue item select | Lead in queue |

---

## `/app/agent`

| Button | Action |
|--------|--------|
| [ ] Dial / Hang up | Call controls |
| [ ] Hold / Transfer / Mute | Secondary controls |
| [ ] Disposition buttons | Post-call |
| [ ] Script section toggle | Collapse script |
| [ ] Notification bell | Header |
| [ ] Lead tab chips | Info / History / Notes |

---

## `/app/leads`

| Button | Action |
|--------|--------|
| [ ] Export CSV | Toolbar |
| [ ] Import CSV | Opens modal |
| [ ] Add lead | Opens form modal |
| [ ] Bulk: Assign agent | Selection bar |
| [ ] Bulk: Add tag | Selection bar |
| [ ] Bulk: Change status | Selection bar |
| [ ] Bulk: Suppress | Selection bar |
| [ ] Bulk: Clear selection | Selection bar |
| [ ] Row: View / Edit / Call / Delete | Table actions |
| [ ] Pagination ‹ 1 › | Footer |
| [ ] Import modal: Cancel / Back / Start / Close / View leads | Wizard |
| [ ] Add lead modal: Cancel / Save | Form |

---

## `/app/campaigns`

| Button | Action |
|--------|--------|
| [ ] New campaign | Hero |
| [ ] Filter tabs | All / Active / Paused / Archived |
| [ ] Archive selected | Bulk |
| [ ] Row: Play/Pause | Status |
| [ ] Row: Edit / Duplicate / Archive / Delete | Actions |
| [ ] Modal: Cancel / Save / Create | Campaign editor |
| [ ] Wizard steps | Multi-step create |

---

## `/app/live`

| Button | Action |
|--------|--------|
| [ ] Refresh wallboard | Hero |
| [ ] Row: Listen | Agent row |
| [ ] Row: Whisper | Agent row |

---

## `/app/callbacks`

| Button | Action |
|--------|--------|
| [ ] Filter chips | Today / Overdue / Upcoming |
| [ ] Call now | Card action |
| [ ] Reschedule | Card action |

---

## `/app/recordings`

| Button | Action |
|--------|--------|
| [ ] Search / filters | Toolbar |
| [ ] Player play/pause | Active recording |
| [ ] Row: Play | Table |
| [ ] Row: Download | Table |
| [ ] Row: Delete | Table |
| [ ] Modal: Close / Cancel / Confirm delete | Delete dialog |

---

## `/app/sales`

| Button | Action |
|--------|--------|
| [ ] + New sale | Hero |
| [ ] + Add product | Hero |

---

## `/app/reports`

| Button | Action |
|--------|--------|
| [ ] Report cards | Open report type |
| [ ] Back to reports | Detail view |
| [ ] Export CSV / PDF | Scheduled reports |
| [ ] Edit / Delete schedule | Inline icon buttons |
| [ ] View details | Agent table |

---

## `/app/compliance`

| Button | Action |
|--------|--------|
| [ ] Tab: Suppression / DNC / Consent / Audit | Section tabs |
| [ ] Add entry | Suppression list |
| [ ] Remove row | 🗑 per row |

---

## `/app/numbers`

| Button | Action |
|--------|--------|
| [ ] Request porting | Hero |
| [ ] Refresh catalog | Hero |
| [ ] Browse catalog | Hero |
| [ ] Tab: Catalog / My numbers | Toolbar |
| [ ] Purchase | Row |
| [ ] Assign / Release | Row |
| [ ] Porting modal: Cancel / Submit | Modal |

---

## `/app/billing`

| Button | Action |
|--------|--------|
| [ ] Plan / usage links | Cards (if any) |

---

## `/app/settings`

| Button | Action |
|--------|--------|
| [ ] Settings category cards | Link cards |

---

## `/app/admin/integrations`

| Button | Action |
|--------|--------|
| [ ] Refresh | Toolbar |
| [ ] Enable toggle | Per integration |
| [ ] Test connection | Per integration |
| [ ] Save settings | Form footer |

---

## `/app/users`

| Button | Action |
|--------|--------|
| [ ] Invite user | Submit |
| [ ] Filter: All roles | Tabs |
| [ ] Row: Edit | Icon |
| [ ] Row: Remove | Icon danger |

---

## `/app/scripts`

| Button | Action |
|--------|--------|
| [ ] New script | Hero |
| [ ] Script list item | Select script |
| [ ] Variable insert chips | Editor toolbar |
| [ ] Add section / Save / Delete | Editor |

---

## `/platform`

| Button | Action |
|--------|--------|
| [ ] Platform action submit | Console form |

---

## `/health`

| Button | Action |
|--------|--------|
| [ ] Back to home | Link |
| [ ] Language switcher | Header |

---

## `/signup`

| Button | Action |
|--------|--------|
| [ ] Submit signup | Form |

---

## Shared components

| Component | Buttons |
|-----------|---------|
| [ ] `script-panel` | Script header toggle, section toggles |
| [ ] `agent-notes` | Add note submit |

---

## Design system (global)

All modules should use **`buttons.module.css`** / **`module-page.module.css`** classes:

- `btnPrimary` — main action
- `btnSecondary` — secondary / cancel
- `btnSuccess` — positive confirm
- `btnDanger` — destructive
- `btnGhost` — low emphasis
- `btnIcon` — table/icon actions
- `btnSmall` — compact toolbar
- `chip` / `chipActive` — filters & tabs

**Do not** use inline `style={{}}` for buttons (fix reports, compliance).

---

## Mobile pass criteria

- [ ] No content clipped under safe areas (notch/home bar)
- [ ] Menu drawer opens/closes; body scroll locked when open
- [ ] All primary actions reachable with thumb (full-width on ≤480px)
- [ ] Tables scroll horizontally inside `.tableScroll`
- [ ] Modals fit viewport; close buttons ≥ 44px
- [ ] Forms stack vertically; inputs full width
- [ ] No emoji-only buttons without `aria-label`

---

*Last updated: deployment session — regenerate after adding new modules.*
