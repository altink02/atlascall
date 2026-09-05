# Call-center quality bar (OSS learnings → AtlasCall)

Date: 2026-09-05

## Repos / products studied

| Source | Lesson for AtlasCall |
|--------|----------------------|
| [vic-agent-ui](https://github.com/masterfermin02/vic-agent-ui) | Agent workspace: status bar, **ManualDialer** (type any number), disposition, websocket call state |
| [OpDesk](https://github.com/Ibrahimgamal99/OpDesk) | Softphone + live ops + recordings in one modern React shell; pause codes matter |
| VICIdial Agent API `external_dial` | Manual outbound is first-class — agents must dial numbers not only hopper leads |
| VICIdial responsive guides | Never rely on fixed pixel agent UIs — stack call controls / lead / script on phone |
| Chatwoot / Twenty | Permission-aware nav, unread badges, list+detail without overlapping chrome |
| VICIdial Layout 3 (Wide) | Lead left · script center · disposition right — fewer mixed columns |
| Softphone icon language | Mute = mic-off, Hold = pause bars, Hangup = phone-off (no letter glyphs) |

## Agent desktop (non-negotiable)

1. **Manual dial** — softphone-style pad (display + 12-key + Dial) on agent desktop (`POST /dialer/manual-dial`)
2. **Queue dial** — Dial next in hopper (`POST /dialer/dial`) — separate compact lane
3. Autodialer module stays queue/campaign ops; do not collapse it into agent desk
4. Softphone panel is line/media controls; manual pad owns outbound number entry when Ready
5. **Stilolaps** — agent personal script notepad (Albanian brand) — editable copy; master Scripta unchanged
6. Call buttons use SVG icons (mic / mic-off / hold / phone-off)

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
