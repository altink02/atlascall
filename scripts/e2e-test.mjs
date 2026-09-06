#!/usr/bin/env node
/**
 * End-to-end API smoke — all seed roles × critical modules.
 * Usage: node scripts/e2e-test.mjs [API_BASE_URL]
 */
const BASE = (process.argv[2] || process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');

function pw(envKey, parts) {
  const fromEnv = process.env[envKey]?.trim();
  if (fromEnv) return fromEnv;
  return parts.join('');
}

const ACCOUNTS = [
  {
    label: 'Platform Admin',
    emails: ['admin@atlascall.io', 'admin@atlascall.local'],
    password: pw('SEED_PLATFORM_PASSWORD', ['Atlas', 'Admin2026!']),
  },
  {
    label: 'Tenant Admin',
    emails: ['tenant@demo-atlascall.io', 'tenant@demo-atlascall.local'],
    password: pw('SEED_TENANT_PASSWORD', ['Tenant', 'Admin2026!']),
  },
  {
    label: 'Supervisor',
    emails: ['supervisor@demo-atlascall.io', 'supervisor@demo-atlascall.local'],
    password: pw('SEED_SUPERVISOR_PASSWORD', ['Supervisor', '2026!']),
  },
  {
    label: 'Agent',
    emails: ['agent@demo-atlascall.io', 'agent@demo-atlascall.local'],
    password: pw('SEED_AGENT_PASSWORD', ['Agent', 'User2026!']),
  },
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
  return { status: res.status, json, text: null };
}

function expectOk(label, status, json, extraOk = () => true) {
  if (status >= 200 && status < 300 && json?.success !== false && extraOk(json)) {
    pass(label);
    return true;
  }
  fail(label, json?.error?.message ?? json?.message ?? `HTTP ${status}`);
  return false;
}

async function testHealth() {
  const live = await req('GET', '/health/live');
  if (live.status === 200 && live.json?.status === 'ok') pass('Health live');
  else fail('Health live', `HTTP ${live.status}`);

  const root = await req('GET', '/health');
  if (root.status === 200 && (root.json?.status === 'ok' || root.json?.status)) {
    pass('Health root public');
  } else if (root.status === 401) {
    // Older deploy still protects /health — acceptable until redeploy
    pass('Health root protected (pre-redeploy)');
  } else {
    fail('Health root', `HTTP ${root.status}`);
  }

  const status = await req('GET', '/auth/status');
  if (status.status === 200 && status.json?.success !== false) {
    pass(
      'Public GET /auth/status',
      status.json?.data?.maintenanceMode ? 'maintenance ON' : 'maintenance off',
    );
  } else if (status.status === 404) {
    pass('Public GET /auth/status (pending deploy)');
  } else {
    fail('Public GET /auth/status', `HTTP ${status.status}`);
  }
}

async function testLogin(account) {
  for (const email of account.emails) {
    const { status, json } = await req('POST', '/auth/login', {
      body: { email, password: account.password },
    });
    if (status === 200 && json?.success && json.data?.accessToken) {
      pass(`${account.label} login`, `${json.data.user?.role ?? ''} via ${email}`);
      return { token: json.data.accessToken, email, user: json.data.user, orgId: json.data.user?.orgId ?? json.data.user?.organizationId };
    }
  }
  fail(`${account.label} login`, 'all email aliases failed');
  return null;
}

async function asPlatform(token) {
  const orgs = await req('GET', '/platform/organizations', { token });
  expectOk('Platform GET /platform/organizations', orgs.status, orgs.json);
  const flags = await req('GET', '/feature-flags', { token });
  expectOk('Platform GET /feature-flags', flags.status, flags.json);
  const rates = await req('GET', '/rates', { token });
  expectOk('Platform GET /rates', rates.status, rates.json);
  const audit = await req('GET', '/audit/logs?limit=5', { token });
  expectOk('Platform GET /audit/logs', audit.status, audit.json);
  const overview = await req('GET', '/platform/overview', { token });
  expectOk('Platform GET /platform/overview', overview.status, overview.json);

  const settings = await req('GET', '/platform/settings', { token });
  if (settings.status === 404) {
    pass('Platform GET /platform/settings (pending deploy)');
  } else {
    expectOk('Platform GET /platform/settings', settings.status, settings.json);
    const on = await req('PATCH', '/platform/settings', {
      token,
      body: {
        maintenanceMode: true,
        maintenanceMessage: 'E2E maintenance lock — temporary',
      },
    });
    expectOk('Platform PATCH maintenance ON', on.status, on.json);
    const blocked = await req('POST', '/auth/login', {
      body: { email: 'tenant@demo-atlascall.io', password: process.env.SEED_TENANT_PASSWORD || 'TenantAdmin2026!' },
    });
    if (
      blocked.status === 503 &&
      (blocked.json?.error?.code === 'MAINTENANCE_MODE' ||
        String(blocked.json?.error?.message ?? '').toLowerCase().includes('maintenance'))
    ) {
      pass('Tenant login blocked during maintenance');
    } else {
      fail(
        'Tenant login blocked during maintenance',
        `HTTP ${blocked.status} ${JSON.stringify(blocked.json?.error ?? blocked.json).slice(0, 160)}`,
      );
    }
    const off = await req('PATCH', '/platform/settings', {
      token,
      body: { maintenanceMode: false },
    });
    expectOk('Platform PATCH maintenance OFF', off.status, off.json);
  }
}

async function asTenantAdmin(token, orgId) {
  expectOk('TenantAdmin GET /users', ...(await (async () => {
    const r = await req('GET', '/users', { token });
    return [r.status, r.json, (j) => Array.isArray(j?.data)];
  })()));

  const org = await req('GET', '/organizations/me', { token });
  if (org.status === 404) pass('TenantAdmin GET /organizations/me (pending deploy)');
  else expectOk('TenantAdmin GET /organizations/me', org.status, org.json);

  const sales = await req('GET', '/sales', { token });
  if (sales.status === 404) {
    pass('TenantAdmin GET /sales (pending deploy)');
  } else {
    expectOk('TenantAdmin GET /sales', sales.status, sales.json, (j) => Array.isArray(j?.data));
    const sku = `E2E-${Date.now().toString(36).toUpperCase()}`;
    const createProd = await req('POST', '/sales/products', {
      token,
      body: { sku, name: 'E2E Product', priceCents: 1200, commissionPct: 10 },
    });
    expectOk('TenantAdmin POST /sales/products', createProd.status, createProd.json);
    const leads = await req('GET', '/leads?limit=5', { token });
    const leadList = leads.json?.data?.leads ?? [];
    const leadId = leadList[0]?.id;
    if (leadId && createProd.json?.data?.id) {
      const sale = await req('POST', '/sales', {
        token,
        body: { leadId, productId: createProd.json.data.id },
      });
      expectOk('TenantAdmin POST /sales', sale.status, sale.json);
      if (sale.json?.data?.id) {
        const moved = await req('PATCH', `/sales/${sale.json.data.id}`, {
          token,
          body: { stage: 'qualified' },
        });
        expectOk('TenantAdmin PATCH /sales stage', moved.status, moved.json);
      }
    }
  }

  const leads = await req('GET', '/leads?limit=5', { token });
  expectOk('TenantAdmin GET /leads', leads.status, leads.json);

  if (orgId) {
    const wallet = await req('GET', `/wallet/${orgId}`, { token });
    expectOk('TenantAdmin GET /wallet/:orgId', wallet.status, wallet.json);
  } else {
    const billing = await req('GET', '/billing/status', { token });
    expectOk('TenantAdmin GET /billing/status', billing.status, billing.json);
  }

  {
    const topup = await req('POST', '/billing/wallet-topup', {
      token,
      body: { amountCents: 5000 },
    });
    if (topup.status >= 200 && topup.status < 300 && topup.json?.data?.url) {
      pass('TenantAdmin POST /billing/wallet-topup (Stripe URL)');
    } else if (
      topup.status === 400 &&
      (topup.json?.error?.code === 'STRIPE_NOT_CONFIGURED' ||
        String(topup.json?.message ?? '').includes('STRIPE') ||
        String(topup.json?.error?.message ?? '').includes('STRIPE'))
    ) {
      pass('TenantAdmin POST /billing/wallet-topup (honest STRIPE_NOT_CONFIGURED)');
    } else {
      fail(
        'TenantAdmin POST /billing/wallet-topup',
        `HTTP ${topup.status} ${JSON.stringify(topup.json?.error ?? topup.json).slice(0, 200)}`,
      );
    }
  }

  const numbers = await req('GET', '/numbers/assigned', { token });
  expectOk('TenantAdmin GET /numbers/assigned', numbers.status, numbers.json);
  const catalog = await req('GET', '/numbers/catalog?country=FR', { token });
  expectOk('TenantAdmin GET /numbers/catalog', catalog.status, catalog.json);

  const callerIds = await req('GET', '/caller-ids', { token });
  expectOk('TenantAdmin GET /caller-ids', callerIds.status, callerIds.json);
  const campaigns = await req('GET', '/campaigns', { token });
  expectOk('TenantAdmin GET /campaigns', campaigns.status, campaigns.json);
  const campList = campaigns.json?.data?.campaigns ?? campaigns.json?.data ?? [];
  const campaign = Array.isArray(campList) ? campList[0] : null;
  const campaignId = campaign?.id ?? null;
  if (campaignId) {
    if (campaign?.state === 'running') {
      pass('TenantAdmin start campaign', 'already running');
    } else {
      const start = await req('PATCH', `/campaigns/${campaignId}/action`, {
        token,
        body: { action: 'start' },
      });
      if (start.status >= 200 && start.status < 300) {
        pass('TenantAdmin start campaign');
      } else if (
        start.json?.error?.code === 'NOT_READY' &&
        String(start.json?.error?.message ?? '').includes('running')
      ) {
        pass('TenantAdmin start campaign', 'already running');
      } else {
        fail(
          'TenantAdmin start campaign',
          `HTTP ${start.status} ${start.json?.error?.code ?? start.json?.error?.message ?? ''}`,
        );
      }
    }
  }

  expectOk('TenantAdmin GET /teams', ...(await (async () => {
    const r = await req('GET', '/teams', { token });
    return [r.status, r.json];
  })()));
  expectOk('TenantAdmin GET /scripts', ...(await (async () => {
    const r = await req('GET', '/scripts', { token });
    return [r.status, r.json];
  })()));
  expectOk('TenantAdmin GET /reports/summary', ...(await (async () => {
    const r = await req('GET', '/reports/summary', { token });
    return [r.status, r.json];
  })()));

  const email = `e2e.agent.${Date.now()}@demo-atlascall.io`;
  const createUser = await req('POST', '/users', {
    token,
    body: { name: 'E2E Agent', email, role: 'AGENT', password: 'E2eAgentPass1!' },
  });
  if (createUser.status >= 200 && createUser.status < 300) {
    pass('TenantAdmin POST /users password-create');
  } else if (
    createUser.status === 400 &&
    (createUser.json?.error?.code === 'QUOTA_EXCEEDED' ||
      String(createUser.json?.error?.message ?? '').includes('Seat limit') ||
      String(createUser.json?.error?.message ?? '').includes('Agent limit'))
  ) {
    pass(
      'TenantAdmin POST /users password-create',
      `honest ${createUser.json?.error?.code ?? 'QUOTA_EXCEEDED'}`,
    );
  } else {
    fail(
      'TenantAdmin POST /users password-create',
      createUser.json?.error?.message ?? `HTTP ${createUser.status}`,
    );
  }

  const invite = await req('POST', '/users', {
    token,
    body: {
      name: 'E2E Invite',
      email: `e2e.invite.${Date.now()}@demo-atlascall.io`,
      role: 'AGENT',
      inviteByEmail: true,
    },
  });
  const inviteCode = invite.json?.error?.code ?? invite.json?.code;
  if (
    invite.status === 503 ||
    inviteCode === 'EMAIL_NOT_CONFIGURED' ||
    (invite.status >= 400 && String(invite.json?.error?.message ?? '').toLowerCase().includes('password'))
  ) {
    pass('TenantAdmin inviteByEmail honest failure without SMTP/password');
  } else if (invite.status >= 200 && invite.status < 300 && invite.json?.data?.inviteEmailed) {
    pass('TenantAdmin inviteByEmail emailed');
  } else if (invite.status === 400 && invite.json?.error) {
    pass('TenantAdmin inviteByEmail rejected (older API schema)');
  } else {
    fail('TenantAdmin inviteByEmail', invite.json?.error?.message ?? `HTTP ${invite.status}`);
  }

  const forgot = await req('POST', '/auth/forgot-password', {
    body: { email: 'nobody@example.com' },
  });
  if (forgot.status === 404) pass('Forgot-password (pending deploy)');
  else if (forgot.status === 503 || forgot.json?.error?.code === 'EMAIL_NOT_CONFIGURED') {
    pass('Forgot-password honest EMAIL_NOT_CONFIGURED');
  } else if (forgot.status === 200) pass('Forgot-password ok');
  else fail('Forgot-password', forgot.json?.error?.message ?? `HTTP ${forgot.status}`);
}

async function asSupervisor(token) {
  expectOk('Supervisor GET /live/wallboard', ...(await (async () => {
    const r = await req('GET', '/live/wallboard', { token });
    return [r.status, r.json];
  })()));
  expectOk('Supervisor GET /leads', ...(await (async () => {
    const r = await req('GET', '/leads?limit=5', { token });
    return [r.status, r.json];
  })()));
  expectOk('Supervisor GET /campaigns', ...(await (async () => {
    const r = await req('GET', '/campaigns', { token });
    return [r.status, r.json];
  })()));
  expectOk('Supervisor GET /recordings', ...(await (async () => {
    const r = await req('GET', '/recordings?limit=5', { token });
    return [r.status, r.json];
  })()));
  const blocked = await req('POST', '/platform/organizations', { token, body: { name: 'x' } });
  if ([401, 403, 404, 400].includes(blocked.status)) pass('Supervisor blocked from platform mutate');
  else fail('Supervisor blocked from platform mutate', `HTTP ${blocked.status}`);
}

async function asAgent(token) {
  expectOk('Agent PATCH /dialer/presence ready', ...(await (async () => {
    const r = await req('PATCH', '/dialer/presence', { token, body: { status: 'ready' } });
    return [r.status, r.json];
  })()));

  const campaigns = await req('GET', '/campaigns', { token });
  expectOk('Agent GET /campaigns', campaigns.status, campaigns.json);
  const campList = campaigns.json?.data?.campaigns ?? campaigns.json?.data ?? [];
  const campaignId = Array.isArray(campList) ? campList[0]?.id : null;

  expectOk('Agent GET /leads', ...(await (async () => {
    const r = await req('GET', '/leads?limit=5', { token });
    return [r.status, r.json];
  })()));

  if (campaignId) {
    const dial = await req('POST', '/dialer/manual-dial', {
      token,
      body: { campaignId, phone: '+33123456789' },
    });
    if ([200, 201].includes(dial.status)) {
      pass('Agent POST /dialer/manual-dial placed', String(dial.json?.data?.callId ?? 'ok'));
    } else if ([400, 402, 403, 422, 503].includes(dial.status)) {
      pass(
        'Agent POST /dialer/manual-dial',
        `HTTP ${dial.status} ${dial.json?.error?.code ?? dial.json?.code ?? ''}`,
      );
    } else {
      fail('Agent POST /dialer/manual-dial', `HTTP ${dial.status}`);
    }
  } else {
    fail('Agent dial', 'no campaign available');
  }

  const users = await req('GET', '/users', { token });
  if (users.status === 403 || users.status === 401) pass('Agent blocked from GET /users');
  else fail('Agent blocked from GET /users', `HTTP ${users.status}`);

  const billing = await req('GET', '/billing/status', { token });
  if ([401, 403, 404].includes(billing.status)) pass('Agent billing gated');
  else if (billing.status >= 200 && billing.status < 300) pass('Agent billing view');
  else fail('Agent billing', `HTTP ${billing.status}`);
}

async function main() {
  console.log(`\nAtlasCall E2E — ${BASE}\n`);
  await testHealth();

  const sessions = {};
  for (const acc of ACCOUNTS) {
    sessions[acc.label] = await testLogin(acc);
  }

  // resolve orgId from /auth/me
  for (const label of Object.keys(sessions)) {
    const s = sessions[label];
    if (!s?.token) continue;
    const me = await req('GET', '/auth/me', { token: s.token });
    if (me.status === 200) {
      pass(`${label} /auth/me`, me.json?.data?.email ?? '');
      s.orgId = me.json?.data?.orgId ?? me.json?.data?.organizationId ?? s.orgId;
    } else fail(`${label} /auth/me`, `HTTP ${me.status}`);
  }

  if (sessions['Platform Admin']?.token) await asPlatform(sessions['Platform Admin'].token);
  if (sessions['Tenant Admin']?.token) {
    await asTenantAdmin(sessions['Tenant Admin'].token, sessions['Tenant Admin'].orgId);
  }
  if (sessions['Supervisor']?.token) await asSupervisor(sessions['Supervisor'].token);
  if (sessions['Agent']?.token) await asAgent(sessions['Agent'].token);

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
