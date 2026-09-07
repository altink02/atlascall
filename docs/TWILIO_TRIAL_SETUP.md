# Free / trial telephony for real PSTN tests

## Hard truth

There is **no unlimited free SIP trunk** that dials real mobile numbers worldwide.

| Option | Real PSTN to your phone? | Notes |
|--------|--------------------------|--------|
| Linphone / SIP2SIP free SIP | **No** | SIP↔SIP only (user@domain) |
| DidHub | Yes (paid / account) | API keys still beta; needs SIP trunk digest |
| CommPeak | Yes (paid) | Left alone for now |
| **Twilio trial** | **Yes (limited)** | **Best free path** — 75 voice minutes, no credit card |

## Recommended: Twilio free trial

1. Sign up: https://www.twilio.com/try-twilio (no CC).
2. Use a **supported signup country** for the trial (e.g. France / Albania). Trials are limited to that country’s dialing rules.
3. Console → copy **Account SID** + **Auth Token**.
4. Get a trial **From** phone number.
5. **Verified Caller IDs** → add/verify `+38344425648` (and/or `+37744425648`). Trial can only call verified numbers.
6. Send the three values (paste in chat or set locally):

```text
TWILIO_ACCOUNT_SID=ACxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxx
TWILIO_FROM_NUMBER=+1xxxxxxxxxx
```

7. We run:

```bash
node .deploy/set-twilio-env.mjs
```

That sets `TELEPHONY_PROVIDER=twilio` and points Voice URL at our hosted TwiML:

- `GET/POST https://atlascall-api.onrender.com/telephony/twiml/outbound`
- Status: `POST …/telephony/webhooks/twilio/status`

### What a successful trial call proves

- Real PSTN ring/answer on your verified mobile.
- Callee hears a short AtlasCall announcement (TwiML `<Say>`).
- Call status updates in AtlasCall.

### What it does **not** prove yet

- Agent mic ↔ callee (media bridge still missing).
- Carrier recordings ingest (Twilio recording can be added later).

## After trial

Upgrade Twilio or finish DidHub SIP trunk digest + enable API keys with DidHub support.
