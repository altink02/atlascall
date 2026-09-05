# Visual Regression Checklist — Design Preview v3

Run: `cd design-preview && pnpm dev` → http://localhost:3100

Toggle roles via topbar chips. Toggle EN / FR / SQ for i18n pass.

## Auth & states

- [ ] `/login` — Login
- [ ] `/login/pending` — Pending approval
- [ ] `/error` — Error state
- [ ] `/demo/loading` — Loading skeleton
- [ ] `*` — 404

## Admin

- [ ] `/` — Dashboard (admin role)
- [ ] `/live` — Live wallboard
- [ ] `/agent` — Agent desk
- [ ] `/autodialer` — Autodialer
- [ ] `/callbacks` — Callbacks
- [ ] `/leads` — Leads table
- [ ] `/leads/import` — Import wizard
- [ ] `/campaigns` — Campaigns
- [ ] `/scripts` — Scripta
- [ ] `/sales` — Sales (table default)
- [ ] `/reports` — Reports
- [ ] `/recordings` — Recordings
- [ ] `/users` — Team members
- [ ] `/numbers` — Phone numbers
- [ ] `/billing` — Subscription
- [ ] `/compliance` — Compliance
- [ ] `/support` — Support
- [ ] `/integrations` — Integrations
- [ ] `/settings` — Settings
- [ ] `/status` — System status
- [ ] `/profile` — Profile
- [ ] `/notifications` — Notifications

## Supervisor

- [ ] Role → supervisor → lands on `/live`
- [ ] Live ops alert strip + campaign health
- [ ] Agent floor tiles with Listen/Coach

## Agent

- [ ] Role → agent → lands on `/agent`
- [ ] Presence bar (Ready / On call / Wrap-up)
- [ ] Disposition grid + keyboard hints 1–5
- [ ] Lead timeline
- [ ] Mobile: bottom nav visible (<768px)

## Platform super admin

- [ ] Role → platform → `/platform`
- [ ] Tabs: Overview, Approvals, Clients, Billing, Audit, Health
- [ ] Amber platform shell identity

## i18n (spot check)

- [ ] FR — Agent desk labels, long French nav
- [ ] SQ — Agent desk, Albanian button expansion

## Accessibility

- [ ] Tab to skip link → main content
- [ ] Cmd+K command palette
- [ ] Focus rings on buttons
- [ ] aria-labels on icon buttons
