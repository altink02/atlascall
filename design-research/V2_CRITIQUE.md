# Design Preview v2 — Brutal Critique (Cycle 2)

| Issue | Severity | v3 fix |
|-------|----------|--------|
| Agent desk not optimized for click count | Critical | Sticky call bar, disposition grid + hotkeys, lead timeline |
| Disposition as stacked buttons | High | 2-col grid, primary outcomes first, kbd hints |
| No visible agent presence / ACW | High | Presence bar: Ready → Connected → Wrap-up |
| Supervisor same landing as admin | High | Supervisor home → Live; tactical KPI strip |
| Platform console too thin | High | Full control plane tabs + audit placeholder |
| No breadcrumbs | Med | Breadcrumb in topbar |
| No skip link / weak a11y | Med | Skip to main, aria labels, kbd focus |
| Mobile agent unsupported | High | Bottom nav for agent role |
| i18n only on nav labels | Med | Expanded FR/SQ on key agent strings |
| Dashboard too card-heavy | Med | Table-first secondary panels |
| Autodialer state machine decorative | Med | Active step indicator + queue prominence |
| Copy slightly generic | Med | Professional copy module |
| No lead timeline | High | Activity list on agent + leads |
| Import wizard flat | Med | Stepper + honest validation counts |
| Notifications drawer basic | Low | Type icons + mark read |

## Design decisions made (no user ask)

- **Full dark UI** — 8hr agent shifts; matches ops software (Five9, dark consoles)
- **Accent #4F7CFF** — telecom trust blue
- **Sales: table default** — kanban secondary (call-center speed)
- **Platform: separate shell accent** — amber border badge "Platform"
- **Supervisor home = /live** — not dashboard
