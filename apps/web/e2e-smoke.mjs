import { chromium } from "playwright";

const BASE = "http://localhost:3000";
const API = "http://localhost:4000";
const results = [];

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (e) {
    results.push({ name, ok: false, error: String(e.message ?? e) });
  }
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();

page.on("pageerror", (err) => {
  if (err.message.includes("Hydration failed")) return;
  results.push({ name: `pageerror: ${err.message.slice(0, 80)}`, ok: false, error: err.message });
});

const PUBLIC_ROUTES = [
  ["/", "ChezRelais"],
  ["/signup", "workspace"],
  ["/health", "status"],
  ["/platform", "Platform"],
];

const APP_ROUTES = [
  "/app",
  "/app/agent",
  "/app/autodialer",
  "/app/leads",
  "/app/campaigns",
  "/app/live",
  "/app/callbacks",
  "/app/recordings",
  "/app/sales",
  "/app/reports",
  "/app/compliance",
  "/app/numbers",
  "/app/billing",
  "/app/users",
  "/app/admin/integrations",
  "/app/settings",
];

await test("API numbers health", async () => {
  const res = await fetch(`${API}/numbers/health`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (!json.ok) throw new Error("health not ok");
});

for (const [path, hint] of PUBLIC_ROUTES) {
  await test(`public ${path}`, async () => {
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector("body", { timeout: 10000 });
    const text = await page.textContent("body");
    if (!text?.toLowerCase().includes(hint.toLowerCase())) {
      throw new Error(`Expected "${hint}" on ${path}`);
    }
  });
}

await context.addCookies([
  {
    name: "atlascall_role",
    value: "TENANT_ADMIN",
    domain: "localhost",
    path: "/",
  },
]);

for (const path of APP_ROUTES) {
  await test(`app route ${path}`, async () => {
    const res = await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    if (!res || res.status() >= 500) throw new Error(`HTTP ${res?.status()}`);
    await page.waitForSelector("main, [class*='main'], body", { timeout: 15000 });
    const body = await page.textContent("body");
    if (!body || body.trim().length < 50) throw new Error("Page appears empty");
  });
}

await test("agent dial button", async () => {
  await page.goto(`${BASE}/app/agent`, { waitUntil: "domcontentloaded", timeout: 30000 });
  const btn = page.getByRole("button", { name: /start call/i });
  await btn.waitFor({ state: "visible", timeout: 15000 });
  await btn.click();
  await page.getByText(/dialing|ringing|connected|cancel/i).first().waitFor({ timeout: 8000 });
});

await test("numbers catalog loads via proxy", async () => {
  const [res] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes("/api/proxy/numbers/catalog") && r.status() === 200,
      { timeout: 20000 },
    ),
    page.goto(`${BASE}/app/numbers`, { waitUntil: "domcontentloaded", timeout: 30000 }),
  ]);
  const json = await res.json();
  if (!json.numbers?.length) throw new Error("No numbers in catalog");
  await page.getByText(/\+33/).first().waitFor({ timeout: 10000 });
});

await test("numbers assign flow", async () => {
  await page.goto(`${BASE}/app/numbers`, { waitUntil: "networkidle", timeout: 30000 });
  const catalogTab = page.getByRole("button", { name: /buy|catalog|acheter|bli/i });
  if (await catalogTab.isVisible()) await catalogTab.click();
  const assignBtn = page.getByRole("button", { name: /^assign$|^cakto$|^assigner$/i }).first();
  if (await assignBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/proxy/numbers/purchase") && r.request().method() === "POST",
        { timeout: 10000 },
      ),
      assignBtn.click(),
    ]);
    if (!res.ok()) throw new Error(`Purchase HTTP ${res.status()}`);
  }
});

await context.clearCookies();
await context.addCookies([
  {
    name: "atlascall_role",
    value: "PLATFORM_SUPER_ADMIN",
    domain: "localhost",
    path: "/",
  },
]);

await test("integrations save via proxy", async () => {
  await page.goto(`${BASE}/app/admin/integrations`, { waitUntil: "networkidle", timeout: 30000 });
  const save = page.getByRole("button", { name: /^save$/i });
  await save.waitFor({ state: "visible", timeout: 15000 });
  const [res] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes("/api/proxy/admin/integrations/") && r.request().method() === "PUT",
      { timeout: 10000 },
    ),
    save.click(),
  ]);
  if (!res.ok()) throw new Error(`Save HTTP ${res.status()}`);
});

await test("sidebar navigation", async () => {
  await page.goto(`${BASE}/app`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.getByRole("link", { name: /agent|autodialer|leads|numbers/i }).first().click();
  await page.waitForURL(/\/app\//, { timeout: 10000 });
});

await test("leads export button present", async () => {
  await context.clearCookies();
  await context.addCookies([
    { name: "atlascall_role", value: "TENANT_ADMIN", domain: "localhost", path: "/" },
  ]);
  await page.goto(`${BASE}/app/leads`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.getByRole("button", { name: /export csv/i }).waitFor({ state: "visible", timeout: 10000 });
});

await browser.close();

const failed = results.filter((r) => !r.ok);
const passed = results.filter((r) => r.ok);
console.log(JSON.stringify({ total: results.length, passed: passed.length, failed: failed.length, failures: failed }, null, 2));
process.exit(failed.length ? 1 : 0);
