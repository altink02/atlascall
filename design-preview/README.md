# AtlasCall Design Preview v3

**Isolated UI/UX prototype** — does NOT modify `apps/web`, `apps/api`, or production code.

## Run locally

```bash
cd design-preview
pnpm dev
```

Open **http://localhost:3100**

- Start at `/login` or click **Enter demo workspace**
- Use top-bar **role switcher**: admin · supervisor · agent · platform
- Use **EN / FR / SQ** to test translations (agent desk fully localized)
- Press **⌘K** (Ctrl+K) for command palette
- **Supervisor** lands on `/live` · **Agent** lands on `/agent`

## v3 highlights

- **Agent desk** — presence bar, sticky call bar, disposition grid with hotkeys 1–5, lead timeline, callback quick-set
- **Supervisor live ops** — alert strip, campaign health, agent floor with Listen/Coach
- **Platform console** — tabbed control plane (approvals, clients, billing, audit, health)
- **Accessibility** — skip link, focus rings, ARIA labels, 44px targets
- **Mobile agent** — bottom navigation bar

## Research docs

See `../design-research/`:

- `COMPETITOR_FEATURE_MATRIX_V2.md`
- `LESSONS_FROM_OTHER_PLATFORMS.md`
- `MISSING_FEATURES_V3.md`
- `DESIGN_SCORE_V3.md`
- `SCREENSHOT_CHECKLIST.md`
- `V2_CRITIQUE.md`

## Design system

`src/styles/design-system.css` — dark ops console, accent `#4F7CFF`, platform amber identity
