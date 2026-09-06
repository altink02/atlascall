#!/usr/bin/env node
/**
 * Upsert CommPeak SIP env on Render atlascall-api and trigger deploy.
 * Only updates SIP_* keys — never replaces the full env set (that wiped DATABASE_URL).
 *
 * Usage:
 *   RENDER_API_KEY=... SIP_USERNAME=... SIP_PASSWORD=... node .deploy/set-commpeak-env.mjs
 */
const SERVICE_ID = 'srv-daa6l795efls73dt4h2g';
const API = `https://api.render.com/v1/services/${SERVICE_ID}`;

const key = process.env.RENDER_API_KEY?.trim();
if (!key) {
  console.error('Set RENDER_API_KEY');
  process.exit(1);
}

const sipUser = process.env.SIP_USERNAME?.trim();
const sipPass = process.env.SIP_PASSWORD?.trim();
if (!sipUser || !sipPass) {
  console.error('Set SIP_USERNAME and SIP_PASSWORD');
  process.exit(1);
}

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status}: ${text.slice(0, 800)}`);
  return text ? JSON.parse(text) : null;
}

async function upsertEnv(k, v) {
  const body = { key: k, value: String(v) };
  try {
    await api('PUT', `${API}/env-vars/${encodeURIComponent(k)}`, body);
  } catch {
    await api('POST', `${API}/env-vars`, body);
  }
}

async function main() {
  const listed = await api('GET', `${API}/env-vars`);
  const existing = new Set(listed.map((row) => row.envVar.key));
  if (!existing.has('DATABASE_URL')) {
    console.error(
      'Refusing to continue: DATABASE_URL is missing. Run: node .deploy/restore-database-url.mjs',
    );
    process.exit(1);
  }

  const callerIdRaw = (process.env.SIP_CALLER_ID || "").trim();
  const callerIdOk =
    callerIdRaw &&
    callerIdRaw !== sipUser &&
    /^\+?[1-9]\d{6,14}$/.test(callerIdRaw.replace(/[\s()-]/g, ""));
  // Never default SIP_CALLER_ID to the SIP username — that breaks CommPeak Allowed Caller IDs.
  const pairs = {
    SIP_PROVIDER: process.env.SIP_PROVIDER || 'commpeak',
    TELEPHONY_PROVIDER: process.env.TELEPHONY_PROVIDER || 'commpeak',
    SIP_USERNAME: sipUser,
    SIP_PASSWORD: sipPass,
    SIP_DOMAIN: process.env.SIP_DOMAIN || 'sip.commpeak.com',
    SIP_PORT: process.env.SIP_PORT || '5060',
    SIP_TRANSPORT: process.env.SIP_TRANSPORT || 'tcp',
    SIP_CHANNEL_LIMIT: process.env.SIP_CHANNEL_LIMIT || '1',
    SIP_WS_URL: process.env.SIP_WS_URL || 'wss://sip.commpeak.com:7443',
    ...(callerIdOk ? { SIP_CALLER_ID: callerIdRaw.startsWith("+") ? callerIdRaw : `+${callerIdRaw.replace(/\D/g, "")}` } : {}),
    ...(process.env.SIP_TECH_PREFIX?.trim()
      ? { SIP_TECH_PREFIX: process.env.SIP_TECH_PREFIX.trim() }
      : {}),
    SIP_ACCOUNT_NAME: process.env.SIP_ACCOUNT_NAME || 'testsip',
    ALLOW_DEMO_NUMBERS: process.env.ALLOW_DEMO_NUMBERS || 'false',
    APP_URL: process.env.APP_URL || 'https://www.chezrelaisak.online',
    APP_NAME: process.env.APP_NAME || 'ChezRelais AK',
  };

  for (const [k, v] of Object.entries(pairs)) {
    await upsertEnv(k, v);
    console.log('upserted', k);
  }

  const check = await api('GET', `${API}/env-vars`);
  const keys = check.map((r) => r.envVar.key).sort();
  if (!keys.includes('DATABASE_URL')) {
    throw new Error('DATABASE_URL disappeared after SIP upsert — aborting deploy');
  }
  console.log('SIP keys ok; DATABASE_URL present');

  const dep = await api('POST', `${API}/deploys`, { clearCache: 'do_not_clear' });
  console.log('Deploy:', dep?.id || dep?.deploy?.id || JSON.stringify(dep).slice(0, 120));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
