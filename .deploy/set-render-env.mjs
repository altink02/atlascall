#!/usr/bin/env node
/**
 * Merge production secrets into Render atlascall-api (PUT replaces full env list).
 * Usage: RENDER_API_KEY=rnd_... node .deploy/set-render-env.mjs
 */
import { randomBytes } from 'node:crypto';

const SERVICE_ID = 'srv-daa6l795efls73dt4h2g';
const API = `https://api.render.com/v1/services/${SERVICE_ID}`;

const key = process.env.RENDER_API_KEY?.trim();
if (!key) {
  console.error('Set RENDER_API_KEY');
  process.exit(1);
}

function gen(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

async function main() {
  const listed = await api('GET', `${API}/env-vars`);
  const byKey = new Map(listed.map((row) => [row.envVar.key, { ...row.envVar }]));

  const upsert = (envKey, value) => byKey.set(envKey, { key: envKey, value });

  upsert('SEED_ON_START', 'false');
  upsert('APP_NAME', 'ChezRelais AK');
  // Prefer www — apex 308s to www; keep APP_URL on the canonical host.
  upsert('APP_URL', 'https://www.chezrelaisak.online');

  const generated = ['SESSION_SECRET', 'INTEGRATION_SECRETS_PEPPER', 'HEALTH_INTERNAL_SECRET', 'TELEPHONY_WEBHOOK_SECRET'];
  for (const envKey of generated) {
    if (!byKey.has(envKey)) {
      upsert(envKey, gen(envKey === 'SESSION_SECRET' ? 48 : 32));
    }
  }

  if (!byKey.has('JWT_SECRET')) {
    upsert('JWT_SECRET', gen(48));
  }

  const payload = [...byKey.values()];
  await api('PUT', `${API}/env-vars`, payload);
  console.log(`Updated ${payload.length} env vars on Render`);

  await api('PATCH', `${API}`, {
    serviceDetails: { healthCheckPath: '/health/live' },
  });
  console.log('healthCheckPath -> /health/live');

  // Trigger deploy so env + health path take effect
  await api('POST', `${API}/deploys`, {});
  console.log('Triggered Render deploy');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
