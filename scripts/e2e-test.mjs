#!/usr/bin/env node
/**
 * End-to-end API smoke test — login, users, leads, support, health.
 * Usage: node scripts/e2e-test.mjs [API_BASE_URL]
 */
const BASE = (process.argv[2] || process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');

function pw(envKey, parts) {
  const fromEnv = process.env[envKey]?.trim();
  if (fromEnv) return fromEnv;
  return parts.join('');
}

const ACCOUNTS = [
  { label: 'Platform Admin', email: 'admin@atlascall.local', password: pw('SEED_PLATFORM_PASSWORD', ['Atlas', 'Admin2026!']) },
  { label: 'Tenant Admin', email: 'tenant@demo-atlascall.local', password: pw('SEED_TENANT_PASSWORD', ['Tenant', 'Admin2026!']) },
  { label: 'Supervisor', email: 'supervisor@demo-atlascall.local', password: pw('SEED_SUPERVISOR_PASSWORD', ['Supervisor', '2026!']) },
  { label: 'Agent', email: 'agent@demo-atlascall.local', password: pw('SEED_AGENT_PASSWORD', ['Agent', 'User2026!']) },
];

const results = [];

function pass(name, detail = '') {
  results.push({ name, ok: true, detail });
  console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`);
}

function fail(name, detail = '') {
  results.push({ name, ok: false, detail });
  console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
}

async function req(method, path, { token, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let json;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function testHealth() {
  const { status, json } = await req('GET', '/health');
  if (status === 200 && json?.status) {
    pass('Health', json.status);
    const pg = json.components?.find((c) => c.name === 'postgres');
    if (pg?.status !== 'healthy') fail('Postgres', pg?.detail ?? 'unhealthy');
    else pass('Postgres connected');
  } else {
    fail('Health', `HTTP ${status}`);
  }
}

async function testLogin(account) {
  const { status, json } = await req('POST', '/auth/login', {
    body: { email: account.email, password: account.password },
  });
  if (status === 200 && json?.success && json.data?.accessToken) {
    pass(`${account.label} login`, json.data.user?.role ?? '');
    return json.data.accessToken;
  }
  fail(`${account.label} login`, json?.error?.message ?? `HTTP ${status}`);
  return null;
}

async function testMe(token, label) {
  const { status, json } = await req('GET', '/auth/me', { token });
  if (status === 200 && json?.data?.email) pass(`${label} /auth/me`, json.data.email);
  else fail(`${label} /auth/me`, json?.error?.message ?? `HTTP ${status}`);
}

async function testUsers(token, label) {
  const { status, json } = await req('GET', '/users', { token });
  if (status === 200 && Array.isArray(json?.data)) pass(`${label} GET /users`, `${json.data.length} users`);
  else fail(`${label} GET /users`, json?.error?.message ?? `HTTP ${status}`);
}

async function testLeads(token, label) {
  const { status, json } = await req('GET', '/leads', { token });
  if (status === 200) pass(`${label} GET /leads`, Array.isArray(json?.data) ? `${json.data.length} leads` : 'ok');
  else fail(`${label} GET /leads`, json?.error?.message ?? `HTTP ${status}`);
}

async function testSupport(token, label, isAdmin) {
  if (isAdmin) {
    const { status, json } = await req('GET', '/support/tickets', { token });
    if (status === 200) pass(`${label} GET /support/tickets`);
    else fail(`${label} GET /support/tickets`, json?.error?.message ?? `HTTP ${status}`);
  } else {
    const { status, json } = await req('POST', '/support/tickets', {
      token,
      body: { subject: 'E2E test', message: 'Automated smoke test ticket' },
    });
    if (status === 200 || status === 201) pass(`${label} POST /support/tickets`);
    else fail(`${label} POST /support/tickets`, json?.error?.message ?? `HTTP ${status}`);
  }
}

async function main() {
  console.log(`\nAtlasCall E2E — ${BASE}\n`);
  await testHealth();

  const tokens = {};
  for (const acc of ACCOUNTS) {
    tokens[acc.label] = await testLogin(acc);
  }

  for (const acc of ACCOUNTS) {
    const token = tokens[acc.label];
    if (!token) continue;
    await testMe(token, acc.label);
    await testUsers(token, acc.label);
    await testLeads(token, acc.label);
    await testSupport(token, acc.label, acc.label === 'Platform Admin');
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.log('\nFailed:');
    for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
    process.exit(1);
  }
  console.log('\nAll E2E checks passed.\n');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
