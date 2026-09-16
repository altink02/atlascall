# AtlasCall

Self-hosted outbound sales call-center platform (web app + agent desktop + telephony adapters + CRM + compliance).

**Status:** Deployed and live — web on Vercel, API + PostgreSQL on Render, auto-deploy on push to `main`.  
**Repo (private):** https://github.com/ulasmango-cmd/atlascall

**Portfolio (public):** https://github.com/ulasmango-cmd/atlascall-portfolio

**Live:** https://www.chezrelaisak.online

## Principles

- Telephony stays behind `TelephonyProvider` (Mock / Asterisk / optional VICIdial).
- Compliance is evaluated **before** dialing; unknown → do not call.
- No secrets in Git.
- Built for France first (opt-in consent rules post-2026-08-11).

## Quick start

```bash
pnpm install
cp .env.example .env
docker compose up -d
pnpm run doctor
pnpm test
pnpm run typecheck
pnpm run build
```

## Docs

- [Research](docs/RESEARCH.md)
- [Dependency decisions](docs/DEPENDENCY_DECISIONS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Decisions](docs/DECISIONS.md)
- [SaaS / subscriptions / numbers](docs/SAAS_PRODUCT.md)
- [Integrations (paste API keys later)](docs/INTEGRATIONS.md)
- [Roadmap](docs/ROADMAP.md)
- [AI handoff (for next session / other AI)](docs/AI_HANDOFF.md)

## Deployment

| Component | Host | Notes |
| :--- | :--- | :--- |
| Web (`apps/web`) | Vercel — project `web`, team `tini6` | domain `www.chezrelaisak.online` |
| API (`apps/api`) | Render — service `atlascall-api`, oregon | https://atlascall-api.onrender.com |
| Database | Render PostgreSQL — `atlascall-db` | plan: free, v17 |
| Worker (`apps/worker`) | not deployed yet | runs locally via `pnpm dev:stack` |

Both web and API auto-deploy on push to `main`. Health check: `GET /health/live`.

## License

Proprietary — all rights reserved. Public presentation lives in
[atlascall-portfolio](https://github.com/ulasmango-cmd/atlascall-portfolio).
