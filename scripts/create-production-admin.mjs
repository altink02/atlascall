#!/usr/bin/env node
/**
 * Create platform admin + demo tenant on production API.
 * Usage: node scripts/create-production-admin.mjs
 */
const BASE = (process.env.API_URL || 'https://atlascall-api.onrender.com').replace(/\/$/, '');

function pw(envKey, parts) {
  const fromEnv = process.env[envKey]?.trim();
  if (fromEnv) return fromEnv;
  return parts.join('');
}

const ADMIN = {
  email: process.env.ADMIN_EMAIL || 'admin@atlascall.io',
  password: pw('ADMIN_PASSWORD', ['Atlas', 'Admin2026!']),
  name: 'Platform Admin',
};

const TENANT = {
  email: 'tenant@demo-atlascall.io',
  password: pw('TENANT_PASSWORD', ['Tenant', 'Admin2026!']),
  name: 'Demo Tenant Admin',
  organizationName: 'Demo AtlasCall Org',
  firstName: 'Demo',
  lastName: 'Admin',
  country: 'FR',
  planCode: 'growth',
};

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  console.log(`\nCreating accounts on ${BASE}\n`);

  const health = await req('GET', '/health');
  if (health.json?.components?.find((c) => c.name === 'postgres')?.status !== 'healthy') {
    console.error('Postgres not healthy on production. Aborting.');
    process.exit(1);
  }

  let adminToken = null;

  const reg = await req('POST', '/auth/register', ADMIN);
  if (reg.status === 200 && reg.json?.success) {
    console.log(`✓ Platform admin registered: ${ADMIN.email}`);
  } else if (reg.json?.error?.code === 'EMAIL_EXISTS') {
    console.log(`• Platform admin already exists: ${ADMIN.email}`);
  } else if (reg.json?.error?.code === 'REGISTRATION_CLOSED') {
    console.log('• Public registration closed — admin may already exist');
  } else {
    console.error('✗ Admin register failed:', reg.status, reg.json?.error);
    process.exit(1);
  }

  const login = await req('POST', '/auth/login', { email: ADMIN.email, password: ADMIN.password });
  if (login.status === 200 && login.json?.data?.accessToken) {
    adminToken = login.json.data.accessToken;
    console.log(`✓ Platform admin login OK (${login.json.data.user?.role})`);
  } else {
    console.error('✗ Admin login failed:', login.status, login.json?.error);
    process.exit(1);
  }

  const tenantReg = await req('POST', '/auth/register', TENANT);
  if (tenantReg.status === 200) {
    console.log(`✓ Tenant admin registered: ${TENANT.email}`);
  } else if (tenantReg.json?.error?.code === 'EMAIL_EXISTS') {
    console.log(`• Tenant admin already exists: ${TENANT.email}`);
  } else {
    console.log('• Tenant register:', tenantReg.json?.error?.message ?? tenantReg.status);
  }

  const tenantLogin = await req('POST', '/auth/login', { email: TENANT.email, password: TENANT.password });
  if (tenantLogin.status !== 200) {
    console.log('• Tenant login skipped (may need seed or ALLOW_PUBLIC_REGISTER)');
  } else {
    const token = tenantLogin.json.data.accessToken;
    console.log(`✓ Tenant admin login OK`);

    for (const [role, email, password, name] of [
      ['SUPERVISOR', 'supervisor@demo-atlascall.io', pw('SUPERVISOR_PASSWORD', ['Supervisor', '2026!']), 'Demo Supervisor'],
      ['AGENT', 'agent@demo-atlascall.io', pw('AGENT_PASSWORD', ['Agent', 'User2026!']), 'Demo Agent'],
    ]) {
      const create = await fetch(`${BASE}/users`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, name, role }),
      });
      const cj = await create.json().catch(() => null);
      if (create.status === 200) console.log(`✓ Created ${role}: ${email}`);
      else if (cj?.error?.code === 'EMAIL_EXISTS') console.log(`• ${role} exists: ${email}`);
      else console.log(`• ${role} create:`, cj?.error?.message ?? create.status);
    }
  }

  console.log('\n--- Credentials ---');
  console.log(`Platform Admin: ${ADMIN.email} / ${ADMIN.password}`);
  console.log(`Tenant Admin:   ${TENANT.email} / ${TENANT.password}`);
  console.log(`Supervisor:     supervisor@demo-atlascall.io / ${pw('SUPERVISOR_PASSWORD', ['Supervisor', '2026!'])}`);
  console.log(`Agent:          agent@demo-atlascall.io / ${pw('AGENT_PASSWORD', ['Agent', 'User2026!'])}`);
  console.log(`\nWeb: https://web-five-rho-47.vercel.app/login\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
