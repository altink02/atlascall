#!/usr/bin/env node
/**
 * Restore DATABASE_URL from Render Postgres link + ensure critical secrets exist.
 * Usage: RENDER_API_KEY=... node .deploy/restore-database-url.mjs
 */
const SERVICE_ID = 'srv-daa6l795efls73dt4h2g';
const POSTGRES_ID = 'dpg-daa2pm8n74is739lkep0-a';
const API = `https://api.render.com/v1/services/${SERVICE_ID}`;

const key = process.env.RENDER_API_KEY?.trim();
if (!key) {
  console.error('Set RENDER_API_KEY');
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
  const info = await api('GET', `https://api.render.com/v1/postgres/${POSTGRES_ID}/connection-info`);
  const dbUrl = info.internalConnectionString;
  if (!dbUrl) throw new Error('No internalConnectionString');

  const listed = await api('GET', `${API}/env-vars`);
  const byKey = new Map(listed.map((row) => [row.envVar.key, clean(row.envVar)]));
  const upsert = (k, v) => byKey.set(k, { key: k, value: String(v) });

  upsert('DATABASE_URL', dbUrl);
  if (!byKey.has('JWT_SECRET') && byKey.has('SESSION_SECRET')) {
    upsert('JWT_SECRET', byKey.get('SESSION_SECRET').value);
  }
  upsert('ALLOW_DEMO_NUMBERS', process.env.ALLOW_DEMO_NUMBERS || 'false');

  const payload = [...byKey.values()];
  await api('PUT', `${API}/env-vars`, payload);
  console.log('Restored DATABASE_URL; env count=', payload.length);
  console.log('Keys include DATABASE_URL=', payload.some((p) => p.key === 'DATABASE_URL'));

  const dep = await api('POST', `${API}/deploys`, {});
  console.log('Deploy:', dep?.id || 'ok');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
