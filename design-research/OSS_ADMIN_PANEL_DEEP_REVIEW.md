# AtlasCall — OSS Admin Panel Deep Review (2026-09)

Goal: extract **admin-panel design DNA** from open-source call-center / CRM products, then propose **5 selectable visual systems** for AtlasCall.

## Sources studied

| Product | Type | What we stole (patterns, not pixels) | Reject |
|---------|------|--------------------------------------|--------|
| **VICIdial / GOautodial** | Outbound CC | Hopper mindset, campaign→list binding, real-time agent grid, disposition-first wrap | 2000s tables, infinite flat menus |
| **OMniLeads** | WebRTC CC | Browser agent desk, supervisor metrics strip, campaign health | Bootstrap clutter, icon soup |
| **FreePBX / Issabel / Wazo** | PBX admin | Settings vs operations split, service health tiles, progressive disclosure | Exposing SIP guts to agents |
| **Chatwoot** | Inbox OSS | Split pane (list + detail), unread badges, permission-aware sidebar | Support-only IA for sales dialer |
| **Twenty CRM** | Modern CRM | Grouped drawer nav, Cmd+K, record views, calm density | No telephony native |
| **EspoCRM / Frappe / Atomic CRM** | Business CRM | Entity admin panels, field grids, list toolbars | ERP chrome / generic React-Admin look |

Commercial pattern checks (not OSS, for quality bar only): Aircall agent focus, Dialpad wallboard, Kavkom role matrix.

## Pattern clusters → AtlasCall versions

| Version ID | Name | Primary inspirations | Personality |
|------------|------|----------------------|-------------|
| **A** | Ops Floor | VICIdial wallboard + OMniLeads metrics | Dense dark ops console |
| **B** | Inbox Desk | Chatwoot + Aircall | Light split-pane workspace |
| **C** | CRM Command | Twenty + Atomic CRM | Clean light SaaS shell |
| **D** | PBX Control | FreePBX + Wazo | Config tiles + health |
| **E** | Outbound Studio | Kavkom workflows + Linear calm | Dark rail + light stage (recommended default) |

## Non-negotiables for AtlasCall (any version)

- Role-filtered nav (agent ≠ admin)
- Persistent call / presence affordance for agent roles
- Campaign + compliance visible before dial
- Tables: sticky header, mono phones, toolbar (search | filters | primary)
- No emoji nav; stroke icons only
- EN / FR / SQ ready (flexible widths)

## How to pick

Open `design-versions/index.html` → flip **A–E** → reply with the letter (or hybrid, e.g. “E shell + A wallboard”).
