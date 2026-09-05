#!/usr/bin/env node
/**
 * Upsert CommPeak SIP env on Render atlascall-api and trigger deploy.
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

function clean(ev) {
  if (ev.fromDatabase) return { key: ev.key, fromDatabase: ev.fromDatabase };
  if (ev.generateValue) return { key: ev.key, generateValue: true };
  return { key: ev.key, value: ev.value ?? '' };
}

async function main() {
  const listed = await api('GET', `${API}/env-vars`);
  const byKey = new Map(listed.map((row) => [row.envVar.key, clean(row.envVar)]));
  const upsert = (k, v) => byKey.set(k, { key: k, value: String(v) });

  upsert('SIP_PROVIDER', process.env.SIP_PROVIDER || 'commpeak');
  upsert('TELEPHONY_PROVIDER', process.env.TELEPHONY_PROVIDER || 'commpeak');
  upsert('SIP_USERNAME', sipUser);
  upsert('SIP_PASSWORD', sipPass);
  upsert('SIP_DOMAIN', process.env.SIP_DOMAIN || 'sip.commpeak.com');
  upsert('SIP_PORT', process.env.SIP_PORT || '5060');
  upsert('SIP_TRANSPORT', process.env.SIP_TRANSPORT || 'udp');
  upsert('SIP_CHANNEL_LIMIT', process.env.SIP_CHANNEL_LIMIT || '1');
  upsert('SIP_WS_URL', process.env.SIP_WS_URL || 'wss://sip.commpeak.com:7443');
  upsert('SIP_CALLER_ID', process.env.SIP_CALLER_ID || sipUser);
  upsert('SIP_ACCOUNT_NAME', process.env.SIP_ACCOUNT_NAME || 'testsip');
  upsert('ALLOW_DEMO_NUMBERS', process.env.ALLOW_DEMO_NUMBERS || 'false');
  upsert('APP_URL', process.env.APP_URL || 'https://www.chezrelaisak.online');
  upsert('APP_NAME', process.env.APP_NAME || 'ChezRelais AK');

  const payload = [...byKey.values()];
  await api('PUT', `${API}/env-vars`, payload);
  console.log(`Updated ${payload.length} env vars`);

  const check = await api('GET', `${API}/env-vars`);
  const sipKeys = check
    .map((r) => r.envVar.key)
    .filter((k) => k.startsWith('SIP_') || k === 'TELEPHONY_PROVIDER' || k === 'ALLOW_DEMO_NUMBERS')
    .sort();
  console.log('SIP keys:', sipKeys.join(', '));

  const dep = await api('POST', `${API}/deploys`, {});
  console.log('Deploy:', dep?.id || dep?.deploy?.id || JSON.stringify(dep).slice(0, 120));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
