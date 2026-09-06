# CommPeak SIP — outbound test calling

ChezRelais AK originates outbound test calls through a modular `TelephonyProvider` / `SipTrunkProvider`. **CommPeak** is the first live SIP trunk adapter.

## Architecture

- `packages/telephony` — `CommPeakProvider` (REGISTER + INVITE over UDP via the `sip` stack)
- `apps/api` — `POST /telephony/test-call` (JWT + `platform.integrations.manage`)
- `apps/web` — `POST /api/telephony/test-call` BFF (forwards to API; **SIP password never sent to the browser** for this flow)
- Admin UI — Integrations page → **CommPeak SIP test call** panel

Browser softphone (agent desk) can still use CommPeak **WSS** (`wss://sip.commpeak.com:7443`) via existing `SIP_WS_URL` / sip.js — that path is separate from the server-side UDP trunk test.

## Environment variables

Set these on the **API** process (and optionally mirror non-secret values for the web softphone):

```env
SIP_PROVIDER=commpeak
# or: TELEPHONY_PROVIDER=commpeak

SIP_USERNAME=your_commpeak_sip_username
SIP_PASSWORD=your_commpeak_sip_password
SIP_DOMAIN=sip.commpeak.com
SIP_PORT=5060
SIP_TRANSPORT=udp
SIP_CHANNEL_LIMIT=1

# Softphone (optional, agent WebRTC)
SIP_WS_URL=wss://sip.commpeak.com:7443
SIP_CALLER_ID=+33XXXXXXXXX
SIP_INVITE_TIMEOUT_MS=30000

# Real app: do not expose mock DID catalog
ALLOW_DEMO_NUMBERS=false
```

Never commit real passwords. Never log `SIP_PASSWORD`, JWTs, or Authorization headers (the provider redacts these).

On **Render** (and many PaaS hosts), outbound **UDP/5060** is often blocked or unreliable. Prefer:

```env
SIP_TRANSPORT=tcp
SIP_REGISTER_TIMEOUT_MS=10000
```

The API will also auto-retry REGISTER over TCP if UDP times out.

## First test call

1. Copy `.env.example` → `.env` and fill `SIP_USERNAME` / `SIP_PASSWORD`.
2. Start the stack: `pnpm dev` (API `:4000`, web `:3000`).
3. Sign in as a **platform** user in **real** auth mode (JWT session).
4. Open **Admin → Integrations**.
5. Enter an E.164 destination (e.g. `+33123456789`) and click **Test Call**.
6. Watch status: `initiating` → `ringing` → `answered` / `failed` / `ended`.

### API (raw)

```http
POST /api/telephony/test-call
Content-Type: application/json

{ "destination": "+33123456789" }
```

Successful initiation returns `{ success, data: { initiated, callId, status, provider } }`.

Poll: `GET /api/telephony/test-call/:callId`  
Hangup: `POST /api/telephony/test-call/:callId/hangup`

## Adding another carrier later

Implement `SipTrunkProvider` + `TelephonyProvider` in `packages/telephony` (see `CommPeakProvider`), then wire it in `apps/api/src/telephony/telephony.service.ts` next to the `commpeak` branch. Dialer / agent UI stay unchanged.
