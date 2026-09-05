# AtlasCall frontend audit checklist

Generated: 2026-09-05  
Scope: `apps/web/src`  
Total files: **159**

## Progress legend

| Mark | Meaning |
|------|---------|
| `[ ]` | Not checked yet |
| `[~]` | In progress |
| `[x]` | Checked, fixed, or confirmed OK |
| `[-]` | Skipped (test-only / pure types / no UI) |

## Critical track

- [x] Mobile nav always open / overlay blocking clicks
- [~] Overlapping / unclickable buttons (z-index / stacking)
- [~] CRM Command design polish
- [~] App API routes (`/api/*`) smoke

## apps/web/src/app

- [ ] `apps/web/src/app/api/auth/change-password/route.ts`
- [ ] `apps/web/src/app/api/auth/login/route.ts`
- [ ] `apps/web/src/app/api/auth/logout/route.ts`
- [ ] `apps/web/src/app/api/auth/me/route.ts`
- [ ] `apps/web/src/app/api/auth/profile/route.ts`
- [ ] `apps/web/src/app/api/auth/register/route.ts`
- [x] `apps/web/src/app/api/demo/enter/route.ts`
- [ ] `apps/web/src/app/api/locale/route.ts`
- [x] `apps/web/src/app/api/proxy/[...path]/route.ts`
- [ ] `apps/web/src/app/api/recordings/[id]/stream/route.ts`
- [ ] `apps/web/src/app/api/role/route.ts`
- [ ] `apps/web/src/app/api/telephony/sip-config/route.ts`
- [x] `apps/web/src/app/app/admin/integrations/integrations-client.tsx`
- [x] `apps/web/src/app/app/admin/integrations/integrations.module.css`
- [x] `apps/web/src/app/app/admin/integrations/page.tsx`
- [x] `apps/web/src/app/app/agent/agent-client.tsx`
- [x] `apps/web/src/app/app/agent/agent-critical-ui.test.ts`
- [x] `apps/web/src/app/app/agent/agent.module.css`
- [ ] `apps/web/src/app/app/agent/page.tsx`
- [ ] `apps/web/src/app/app/app-client.module.css`
- [ ] `apps/web/src/app/app/app-client.tsx`
- [ ] `apps/web/src/app/app/app.module.css`
- [ ] `apps/web/src/app/app/autodialer/autodialer-client.tsx`
- [ ] `apps/web/src/app/app/autodialer/autodialer.module.css`
- [ ] `apps/web/src/app/app/autodialer/page.tsx`
- [ ] `apps/web/src/app/app/billing/billing-client.tsx`
- [ ] `apps/web/src/app/app/billing/page.tsx`
- [ ] `apps/web/src/app/app/callbacks/callbacks-client.tsx`
- [ ] `apps/web/src/app/app/callbacks/callbacks.module.css`
- [ ] `apps/web/src/app/app/callbacks/page.tsx`
- [ ] `apps/web/src/app/app/campaigns/campaigns-client.tsx`
- [x] `apps/web/src/app/app/campaigns/campaigns.module.css`
- [ ] `apps/web/src/app/app/campaigns/page.tsx`
- [ ] `apps/web/src/app/app/compliance/compliance-client.tsx`
- [ ] `apps/web/src/app/app/compliance/compliance.module.css`
- [ ] `apps/web/src/app/app/compliance/page.tsx`
- [ ] `apps/web/src/app/app/leads/leads-client.tsx`
- [x] `apps/web/src/app/app/leads/leads.module.css`
- [ ] `apps/web/src/app/app/leads/page.tsx`
- [ ] `apps/web/src/app/app/live/live-client.tsx`
- [ ] `apps/web/src/app/app/live/live.module.css`
- [ ] `apps/web/src/app/app/live/page.tsx`
- [ ] `apps/web/src/app/app/loading.tsx`
- [ ] `apps/web/src/app/app/numbers/numbers-client.tsx`
- [ ] `apps/web/src/app/app/numbers/numbers.module.css`
- [ ] `apps/web/src/app/app/numbers/page.tsx`
- [ ] `apps/web/src/app/app/page.tsx`
- [ ] `apps/web/src/app/app/recordings/page.tsx`
- [ ] `apps/web/src/app/app/recordings/recordings-archive.tsx`
- [ ] `apps/web/src/app/app/recordings/recordings-client.tsx`
- [ ] `apps/web/src/app/app/recordings/recordings.module.css`
- [ ] `apps/web/src/app/app/reports/page.tsx`
- [ ] `apps/web/src/app/app/reports/reports-client.tsx`
- [ ] `apps/web/src/app/app/reports/reports.module.css`
- [ ] `apps/web/src/app/app/sales/page.tsx`
- [ ] `apps/web/src/app/app/sales/sales-client.module.css`
- [ ] `apps/web/src/app/app/sales/sales-client.tsx`
- [ ] `apps/web/src/app/app/sales/sales.module.css`
- [ ] `apps/web/src/app/app/scripts/page.tsx`
- [ ] `apps/web/src/app/app/scripts/scripts-client.tsx`
- [ ] `apps/web/src/app/app/scripts/scripts.module.css`
- [ ] `apps/web/src/app/app/settings/page.tsx`
- [ ] `apps/web/src/app/app/settings/settings-client.tsx`
- [ ] `apps/web/src/app/app/settings/settings.module.css`
- [ ] `apps/web/src/app/app/support/page.tsx`
- [ ] `apps/web/src/app/app/support/support-client.tsx`
- [ ] `apps/web/src/app/app/support/support.module.css`
- [ ] `apps/web/src/app/app/users/page.tsx`
- [ ] `apps/web/src/app/app/users/users-client.tsx`
- [ ] `apps/web/src/app/app/users/users.module.css`
- [x] `apps/web/src/app/globals.css`
- [ ] `apps/web/src/app/health/health.module.css`
- [ ] `apps/web/src/app/health/page.tsx`
- [x] `apps/web/src/app/layout.tsx`
- [ ] `apps/web/src/app/login/auth-form.tsx`
- [ ] `apps/web/src/app/login/page.tsx`
- [ ] `apps/web/src/app/marketing.css`
- [x] `apps/web/src/app/page.module.css`
- [ ] `apps/web/src/app/page.tsx`
- [ ] `apps/web/src/app/platform/page.tsx`
- [ ] `apps/web/src/app/platform/platform-console.tsx`
- [ ] `apps/web/src/app/platform/platform.module.css`
- [ ] `apps/web/src/app/signup/page.tsx`
- [ ] `apps/web/src/app/signup/pending/page.tsx`
- [ ] `apps/web/src/app/signup/signup-form.tsx`
- [ ] `apps/web/src/app/support/page.tsx`
- [ ] `apps/web/src/app/support/support.module.css`

## apps/web/src/auth

- [ ] `apps/web/src/auth/app-context.ts`
- [ ] `apps/web/src/auth/get-auth-context.ts`
- [ ] `apps/web/src/auth/get-role.ts`
- [ ] `apps/web/src/auth/role-config.ts`
- [ ] `apps/web/src/auth/session-config.ts`

## apps/web/src/components

- [ ] `apps/web/src/components/agent-notes.module.css`
- [ ] `apps/web/src/components/agent-notes.tsx`
- [x] `apps/web/src/components/app-shell-layout.tsx`
- [x] `apps/web/src/components/app-shell.module.css`
- [ ] `apps/web/src/components/app-shell.tsx`
- [ ] `apps/web/src/components/app-toast.module.css`
- [ ] `apps/web/src/components/app-toast.tsx`
- [ ] `apps/web/src/components/auth/auth-layout.module.css`
- [ ] `apps/web/src/components/auth/auth-layout.tsx`
- [x] `apps/web/src/components/breadcrumbs.module.css`
- [x] `apps/web/src/components/breadcrumbs.tsx`
- [x] `apps/web/src/components/buttons.module.css`
- [ ] `apps/web/src/components/demo-page.tsx`
- [x] `apps/web/src/components/language-switcher.module.css`
- [ ] `apps/web/src/components/language-switcher.tsx`
- [x] `apps/web/src/components/marketing-nav.tsx`
- [ ] `apps/web/src/components/marketing/brand-logo.tsx`
- [ ] `apps/web/src/components/marketing/brand-wordmark.tsx`
- [ ] `apps/web/src/components/marketing/brand.module.css`
- [ ] `apps/web/src/components/marketing/feature-icons.tsx`
- [ ] `apps/web/src/components/marketing/hero-visual.tsx`
- [ ] `apps/web/src/components/marketing/marketing-footer.module.css`
- [ ] `apps/web/src/components/marketing/marketing-footer.tsx`
- [ ] `apps/web/src/components/marketing/plan-mascot.tsx`
- [ ] `apps/web/src/components/marketing/showcase-illustration.module.css`
- [ ] `apps/web/src/components/marketing/showcase-illustration.tsx`
- [ ] `apps/web/src/components/marketing/testimonial-avatar.tsx`
- [ ] `apps/web/src/components/module-info.module.css`
- [ ] `apps/web/src/components/module-info.tsx`
- [ ] `apps/web/src/components/module-page-header.tsx`
- [x] `apps/web/src/components/module-page.module.css`
- [x] `apps/web/src/components/notification-center.module.css`
- [ ] `apps/web/src/components/notification-center.tsx`
- [x] `apps/web/src/components/role-switcher.module.css`
- [ ] `apps/web/src/components/role-switcher.tsx`
- [ ] `apps/web/src/components/safe-external-link.tsx`
- [ ] `apps/web/src/components/script-panel.tsx`
- [ ] `apps/web/src/components/scripta/scripta-panel.module.css`
- [ ] `apps/web/src/components/scripta/scripta-panel.tsx`
- [x] `apps/web/src/components/softphone/softphone-panel.module.css`
- [ ] `apps/web/src/components/softphone/softphone-panel.test.ts`
- [ ] `apps/web/src/components/softphone/softphone-panel.tsx`

## apps/web/src/demo

- [ ] `apps/web/src/demo/agent-data.ts`
- [ ] `apps/web/src/demo/recordings-store.ts`
- [ ] `apps/web/src/demo/seed.ts`

## apps/web/src/i18n

- [ ] `apps/web/src/i18n/catalog.ts`
- [ ] `apps/web/src/i18n/client-dict.tsx`
- [ ] `apps/web/src/i18n/config.ts`
- [ ] `apps/web/src/i18n/format.ts`
- [ ] `apps/web/src/i18n/get-dictionary.ts`
- [ ] `apps/web/src/i18n/i18n.test.ts`
- [ ] `apps/web/src/i18n/messages/en.ts`
- [ ] `apps/web/src/i18n/messages/fr.ts`
- [ ] `apps/web/src/i18n/messages/partials/module-pages.ts`
- [ ] `apps/web/src/i18n/messages/sq.ts`
- [ ] `apps/web/src/i18n/types.ts`

## apps/web/src/lib

- [ ] `apps/web/src/lib/demo-persona.ts`
- [ ] `apps/web/src/lib/integration-docs.ts`
- [ ] `apps/web/src/lib/live-api.ts`
- [ ] `apps/web/src/lib/nav/app-nav.test.ts`
- [ ] `apps/web/src/lib/nav/app-nav.ts`
- [ ] `apps/web/src/lib/safe-url.ts`
- [ ] `apps/web/src/lib/scripta.ts`
- [ ] `apps/web/src/lib/telephony/sip-client.test.ts`
- [ ] `apps/web/src/lib/telephony/sip-client.ts`
- [ ] `apps/web/src/lib/telephony/sip-config.test.ts`
- [ ] `apps/web/src/lib/telephony/sip-config.ts`

## Session log

| Time | Files | Notes |
|------|-------|-------|
| 2026-09-05 | shell, marketing nav, softphone, agent | Fixed mobile drawer always-open + stacking |

