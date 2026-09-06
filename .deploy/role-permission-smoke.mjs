/**
 * Live multi-role API permission smoke against production (or API_BASE).
 * Read-mostly: never activates emergency-stop; never places test-calls.
 *
 * Usage: node .deploy/role-permission-smoke.mjs
 * Env: API_BASE (default https://atlascall-api.onrender.com)
 */
const API = (process.env.API_BASE || "https://atlascall-api.onrender.com").replace(/\/$/, "");

const ACCOUNTS = [
  {
    role: "PLATFORM_SUPER_ADMIN",
    email: process.env.SMOKE_ADMIN_EMAIL || "admin@atlascall.io",
    password: process.env.SMOKE_ADMIN_PASSWORD || "AtlasAdmin2026!",
  },
  {
    role: "TENANT_ADMIN",
    email: process.env.SMOKE_TENANT_EMAIL || "tenant@demo-atlascall.io",
    password: process.env.SMOKE_TENANT_PASSWORD || "TenantAdmin2026!",
  },
  {
    role: "SUPERVISOR",
    email: process.env.SMOKE_SUPERVISOR_EMAIL || "supervisor@demo-atlascall.io",
    password: process.env.SMOKE_SUPERVISOR_PASSWORD || "Supervisor2026!",
  },
  {
    role: "AGENT",
    email: process.env.SMOKE_AGENT_EMAIL || "agent@demo-atlascall.io",
    password: process.env.SMOKE_AGENT_PASSWORD || "AgentUser2026!",
  },
];

/** Expect allow (2xx) or deny (403). */
const CHECKS = [
  {
    id: "GET /platform/settings",
    method: "GET",
    path: "/platform/settings",
    allow: ["PLATFORM_SUPER_ADMIN"],
    deny: ["TENANT_ADMIN", "SUPERVISOR", "AGENT"],
  },
  {
    id: "GET /live/wallboard",
    method: "GET",
    path: "/live/wallboard",
    allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN", "SUPERVISOR"],
    deny: ["AGENT"],
  },
  {
    id: "GET /billing/status",
    method: "GET",
    path: "/billing/status",
    allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN"],
    deny: ["SUPERVISOR", "AGENT"],
  },
  {
    id: "GET /users",
    method: "GET",
    path: "/users",
    // Product: seat/user admin is tenant-admin+ (service assertManage). Supervisor has teams.manage but not users.manage.
    allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN"],
    deny: ["SUPERVISOR", "AGENT"],
  },
  {
    id: "GET /telephony/providers",
    method: "GET",
    path: "/telephony/providers",
    allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN", "SUPERVISOR", "AGENT"],
    deny: [],
  },
  {
    id: "GET /scripts",
    method: "GET",
    path: "/scripts",
    allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN", "SUPERVISOR", "AGENT"],
    deny: [],
  },
  {
    id: "GET /campaigns/emergency-status",
    method: "GET",
    path: "/campaigns/emergency-status",
    pathFor: (role, orgId) =>
      role === "PLATFORM_SUPER_ADMIN" && orgId
        ? `/campaigns/emergency-status?organizationId=${encodeURIComponent(orgId)}`
        : "/campaigns/emergency-status",
    allow: ["PLATFORM_SUPER_ADMIN", "TENANT_ADMIN", "SUPERVISOR", "AGENT"],
    deny: [],
  },
  {
    id: "POST /campaigns/emergency-stop (deny-only probe)",
    method: "POST",
    path: "/campaigns/emergency-stop",
    body: { reason: "role-smoke-probe-should-403" },
    allow: [], // do not activate stop in smoke
    deny: ["SUPERVISOR", "AGENT"],
    // Tenant/platform allowed by policy but skipped here on purpose
  },
];

async function login(email, password) {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`login ${email}: HTTP ${res.status} ${json?.error?.message || json?.message || ""}`);
  }
  const token = json?.data?.accessToken;
  if (!token) throw new Error(`login ${email}: no accessToken`);
  return { token, user: json.data.user };
}

async function request(token, { method, path, body }) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.status;
}

function isAllowStatus(status) {
  return status >= 200 && status < 300;
}

function isDenyStatus(status) {
  return status === 403;
}

const results = [];
let failed = 0;
/** Filled from tenant login so platform admin can query org-scoped routes. */
let demoOrgId = process.env.SMOKE_DEMO_ORG_ID || "";

console.log(`API ${API}`);

/** Pass 1: login every role (captures demo org from tenant users). */
const sessions = new Map();
for (const account of ACCOUNTS) {
  try {
    const session = await login(account.email, account.password);
    sessions.set(account.role, session);
    console.log(`OK login ${account.role} (${account.email}) → ${session.user?.role}`);
    if (session.user?.organizationId && !demoOrgId) {
      demoOrgId = session.user.organizationId;
    }
    if (session.user?.role && session.user.role !== account.role) {
      results.push({
        role: account.role,
        check: "login role match",
        ok: false,
        detail: `expected ${account.role} got ${session.user.role}`,
      });
      failed++;
    }
  } catch (err) {
    console.error(`FAIL login ${account.role}: ${err.message}`);
    results.push({ role: account.role, check: "login", ok: false, detail: String(err.message) });
    failed++;
  }
}
if (demoOrgId) console.log(`demoOrgId ${demoOrgId}`);

/** Pass 2: permission probes. */
for (const account of ACCOUNTS) {
  const session = sessions.get(account.role);
  if (!session) continue;

  for (const check of CHECKS) {
    const expectAllow = check.allow.includes(account.role);
    const expectDeny = check.deny.includes(account.role);
    if (!expectAllow && !expectDeny) continue;

    let path = check.path;
    if (typeof check.pathFor === "function") {
      path = check.pathFor(account.role, demoOrgId);
    }
    const status = await request(session.token, { method: check.method, path, body: check.body });
    let ok = false;
    let detail = `HTTP ${status}`;
    if (expectAllow) {
      ok = isAllowStatus(status);
      if (!ok) detail += " (expected 2xx allow)";
    } else {
      ok = isDenyStatus(status);
      if (!ok) detail += " (expected 403 deny)";
    }
    results.push({ role: account.role, check: check.id, ok, detail });
    if (!ok) {
      failed++;
      console.error(`FAIL ${account.role} ${check.id}: ${detail}`);
    } else {
      console.log(`OK   ${account.role} ${check.id}: ${detail}`);
    }
  }
}

console.log("\n--- summary ---");
console.log(`passed ${results.filter((r) => r.ok).length}/${results.length}, failed ${failed}`);
if (failed > 0) process.exit(1);
