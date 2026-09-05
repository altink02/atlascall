# Call-center quality bar (OSS learnings → AtlasCall)

Date: 2026-09-05

## Repos / products studied

| Source | Lesson for AtlasCall |
|--------|----------------------|
| [vic-agent-ui](https://github.com/masterfermin02/vic-agent-ui) | Agent workspace as dedicated screen: status bar, dial, disposition, websocket call state |
| [OpDesk](https://github.com/Ibrahimgamal99/OpDesk) | Softphone + live ops + recordings in one modern React shell; pause codes matter |
| VICIdial responsive guides | Never rely on fixed pixel agent UIs — stack call controls / lead / script on phone |
| Chatwoot / Twenty | Permission-aware nav, unread badges, list+detail without overlapping chrome |
| Kavkom (pattern bar) | France compliance + role matrix visible before dial — keep that DNA |

## Mobile first-page rules (enforced)

1. First viewport = brand + headline + CTAs (not decorative mockup)
2. Touch targets ≥ 44px
3. Drawer closed by default; no invisible overlays stealing clicks
4. Safe-area insets for notched phones

## API readiness checklist

- Proxy path allowlist + traversal guard present
- Auth cookies set by `/api/auth/login`
- Module clients already call `/api/proxy/...` — keep contracts stable
- Softphone uses SIP config route when telephony goes live

## Security

- Snyk Code (web + api src): 0 high
- Snyk SCA (web + api): 0 high
