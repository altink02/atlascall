# AtlasCall

Self-hosted outbound sales call-center platform (web app + agent desktop + telephony adapters + CRM + compliance).

**Status:** Phase 0 foundation — research complete, core packages bootstrapped.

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
- [Roadmap](docs/ROADMAP.md)

## License

Application code: TBD (commercial-friendly; see dependency docs for AGPL isolation of optional engines).
