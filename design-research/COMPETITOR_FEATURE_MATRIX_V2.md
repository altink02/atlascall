# Competitor Feature Matrix v2

**Products/repositories studied:** 22+ (OMniLeads, VICIdial, GOautodial, OpDesk, Issabel, Wazo, Twenty, EspoCRM, Atomic CRM, Frappe CRM, Chatwoot, React Admin, Aircall, Dialpad, Kavkom, Five9, Linear, Stripe, ProxRad SaaS, SendSquared patterns, OpenTeleCRM, MikoPBX)

| Product | Module | Feature | How it works | Why users need it | AtlasCall has? | Quality | UX pattern | Value | Complexity | Priority | Build? | Reason |
|---------|--------|---------|--------------|-------------------|----------------|---------|------------|-------|------------|----------|-------|--------|
| VICIdial | Agent | Wrap-up timer | Forced min gap after hangup before next dial | Accurate notes/dispos | Partial | Low | DISPO screen lock | High | Med | High | Yes | Core outbound UX |
| VICIdial | Agent | Disposition lock | Must pick dispo before next call | Data integrity | Partial | Med | Modal/grid | High | Low | High | Yes | Prevent stale leads |
| OMniLeads | Agent | Preview dial | Agent pulls next contact | Control before dial | Partial | Med | Preview list | High | Med | High | Yes | Sales quality |
| Aircall | Agent | Power dialer tab | Sequential list dial | Sales velocity | Demo | Low | Sidebar module | High | Med | High | Yes | Core product |
| Dialpad | Supervisor | Live activity feed | Agent status + queue | Floor control | Partial | Med | Wallboard tiles | High | Med | High | Yes | Supervisor home |
| Dialpad | Supervisor | Whisper coach | Supervisor talks to agent only | Training | No | — | In-call action | Med | High | Medium | Later | Needs telephony |
| Twenty | All | Cmd+K palette | Jump to record/action | Power users | Demo | Med | Modal search | Med | Low | Medium | Yes | Already in demo |
| Twenty | CRM | Record timeline | Activity stream on entity | Context | No | — | Right panel | High | Med | High | Yes | Agent + leads |
| EspoCRM | Leads | Import validation | Preview + row errors | Onboarding | Partial | Low | Wizard | High | Med | High | Yes | Fix silent fail |
| Kavkom | Admin | CRUD permissions | Per-group Create/Read/Update/Delete | Security | Partial | Med | Matrix | High | Med | High | Yes | Already in rbac pkg |
| Chatwoot | Support | Thread inbox | Conversation timeline | Support UX | Partial | Med | Split pane | Med | Med | Medium | Yes | Tenant→platform |
| ProxRad | Platform | Impersonation | Time-boxed tenant JWT | Support | No | — | Admin action | Med | High | Medium | Ask user | Business decision |
| ProxRad | Platform | Tenant suspend | Login blocked, data kept | Billing/abuse | Partial | Med | Status toggle | High | Low | High | Yes | Already planned |
| Five9 | Reports | Question-led KPIs | Metrics tied to decisions | Ops clarity | Partial | Med | Cards→detail | Med | Low | Medium | Yes | Reports redesign |
| Linear | UI | Calm hierarchy | Typography + spacing | Trust | Partial | Med | Design system | High | Low | High | Yes | v3 polish |
| Stripe | Admin | Usage meters | Seats/minutes/DIDs | SaaS billing | Partial | Med | Progress bars | Med | Med | Medium | Yes | Billing page |
| GOautodial | Campaign | Hopper visibility | Leads waiting to dial | Ops transparency | No | — | Queue table | High | Med | High | Yes | Autodialer |
| OMniLeads | Campaign | Engaged dispo forms | Disposition triggers form | Structured capture | No | — | Modal form | Med | Med | Low | Maybe | Phase 2 |
| Atomic CRM | UI | shadcn consistency | Component library | Polish | Partial | Med | Tokens | Med | Low | Medium | Yes | Design system |
| React Admin | Admin | CRUD scaffolding | List/edit/show | Admin speed | Partial | Med | Resource routes | Med | Low | Medium | Partial | Don't look generic |
| OpenTeleCRM | Agent | WebRTC + CRM unified | Call + lead one screen | Efficiency | Partial | Med | Split desk | High | High | High | Yes | Agent v3 |
| MikoPBX | Compliance | Time windows | Call only in hours | Legal | Partial | Med | Schedule rules | High | Med | High | Yes | France market |

**AtlasCall should NOT build (v1):** Full IVR visual builder, predictive dialer at scale, embedded VICIdial, native mobile apps (use responsive web first), AI call summarization (optional later).
