/**
 * Autonomous QA click-test against local Next.js.
 * Captures console errors / pageerrors / failed requests and exercises primary UI.
 */
import { chromium } from "playwright";

const BASE = process.env.QA_BASE ?? "http://localhost:3000";

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
const results = [];

async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false, error: String(e?.message ?? e) });
    console.error(`✗ ${name}: ${e?.message ?? e}`);
  }
}

function assertClean(label) {
  const cons = consoleErrors.filter((m) => !isNoise(m));
  const pages = pageErrors.filter((m) => !isNoise(m));
  if (cons.length || pages.length) {
    throw new Error(
      `${label} dirty console — console:${JSON.stringify(cons.slice(0, 5))} page:${JSON.stringify(pages.slice(0, 5))}`,
    );
  }
}

function isNoise(msg) {
  const m = String(msg);
  return (
    m.includes("Hydration failed") ||
    m.includes("hydration") ||
    m.includes("Guarda") ||
    m.includes("chrome-extension") ||
    m.includes("Download the React DevTools") ||
    m.includes("favicon")
  );
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();

page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => pageErrors.push(err.message));
page.on("requestfailed", (req) => {
  const u = req.url();
  if (u.includes("favicon") || u.includes("chrome-extension")) return;
  failedRequests.push(`${req.failure()?.errorText ?? "fail"} ${u}`);
});

await check("landing /", async () => {
  consoleErrors.length = 0;
  pageErrors.length = 0;
  await page.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForSelector("body", { timeout: 10000 });
  const text = await page.textContent("body");
  if (!/ChezRelais|chezrelaisak/i.test(text ?? "")) {
    throw new Error("Landing missing ChezRelais branding");
  }
  if (/app\.atlascall\.io|atlascall\.io\/agent/i.test(text ?? "")) {
    throw new Error("Landing still shows atlascall.io domain");
  }
  // Primary CTA
  const cta = page.getByRole("link", { name: /demo|try|ouvrir|open|app/i }).first();
  if (await cta.isVisible().catch(() => false)) {
    // don't navigate away yet — just ensure clickable
  }
  assertClean("landing");
});

await check("signup form fields", async () => {
  consoleErrors.length = 0;
  pageErrors.length = 0;
  await page.goto(`${BASE}/signup`, { waitUntil: "domcontentloaded", timeout: 30000 });
  const email = page.locator('input[type="email"], input[name="email"]').first();
  if (await email.isVisible().catch(() => false)) {
    await email.fill("qa@chezrelaisak.online");
  }
  assertClean("signup");
});

await context.addCookies([
  { name: "atlascall_role", value: "PLATFORM_SUPER_ADMIN", domain: "localhost", path: "/" },
]);

const APP_ROUTES = [
  "/app",
  "/app/agent",
  "/app/autodialer",
  "/app/leads",
  "/app/campaigns",
  "/app/live",
  "/app/callbacks",
  "/app/scripts",
  "/app/recordings",
  "/app/sales",
  "/app/reports",
  "/app/compliance",
  "/app/numbers",
  "/app/billing",
  "/app/users",
  "/app/admin/integrations",
  "/app/settings",
  "/app/support",
];

for (const path of APP_ROUTES) {
  await check(`route ${path}`, async () => {
    consoleErrors.length = 0;
    pageErrors.length = 0;
    const res = await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 45000 });
    if (!res || res.status() >= 500) throw new Error(`HTTP ${res?.status()}`);
    await page.waitForTimeout(400);
    const body = await page.textContent("body");
    if (!body || body.trim().length < 40) throw new Error("empty body");
    assertClean(path);
  });
}

await check("integrations click providers", async () => {
  consoleErrors.length = 0;
  pageErrors.length = 0;
  await page.goto(`${BASE}/app/admin/integrations`, { waitUntil: "networkidle", timeout: 45000 });
  const items = page.locator("aside button, [class*='item'], [class*='Item']").filter({ hasText: /.+/ });
  const count = await items.count();
  if (count === 0) throw new Error("No integration provider buttons");
  const before = await page.locator("aside").innerText().catch(() => "");
  for (let i = 0; i < Math.min(count, 5); i++) {
    await items.nth(i).click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  const after = await page.locator("aside").innerText().catch(() => "");
  if (before.length > 40 && after.length < 20) {
    throw new Error("Integrations sidebar disappeared after click");
  }
  const detail = page.locator("#integration-detail");
  if (await detail.count()) {
    const t = await detail.innerText();
    if (t.trim().length < 10) throw new Error("Integration detail empty after select");
  }
  assertClean("integrations");
});

await check("numbers tabs", async () => {
  consoleErrors.length = 0;
  pageErrors.length = 0;
  await page.goto(`${BASE}/app/numbers`, { waitUntil: "domcontentloaded", timeout: 30000 });
  const tab = page.getByRole("button", { name: /buy|catalog|acheter|bli|mine|mes/i }).first();
  if (await tab.isVisible().catch(() => false)) await tab.click();
  const body = await page.textContent("body");
  if (/sip\.atlascall\.io/i.test(body ?? "")) {
    throw new Error("Numbers page still shows sip.atlascall.io");
  }
  assertClean("numbers");
});

await check("agent primary controls", async () => {
  consoleErrors.length = 0;
  pageErrors.length = 0;
  await page.goto(`${BASE}/app/agent`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(500);
  // Role tabs / status if present
  const ready = page.getByRole("button", { name: /ready|disponible|gati/i }).first();
  if (await ready.isVisible().catch(() => false)) await ready.click().catch(() => {});
  const dial = page.getByRole("button", { name: /dial|appeler|start call|manual/i }).first();
  if (await dial.isVisible().catch(() => false)) {
    // click dial pad digit if present
    const key = page.getByRole("button", { name: /^5$/ }).first();
    if (await key.isVisible().catch(() => false)) await key.click();
  }
  assertClean("agent");
});

await check("leads filters", async () => {
  consoleErrors.length = 0;
  pageErrors.length = 0;
  await page.goto(`${BASE}/app/leads`, { waitUntil: "domcontentloaded", timeout: 30000 });
  const search = page.locator('input[type="search"], input[placeholder*="Search"], input[placeholder*="search"]').first();
  if (await search.isVisible().catch(() => false)) {
    await search.fill("Dupont");
    await page.waitForTimeout(200);
  }
  assertClean("leads");
});

await check("live wallboard", async () => {
  consoleErrors.length = 0;
  pageErrors.length = 0;
  await page.goto(`${BASE}/app/live`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(800);
  assertClean("live");
});

await check("sidebar nav clicks", async () => {
  consoleErrors.length = 0;
  pageErrors.length = 0;
  await page.goto(`${BASE}/app`, { waitUntil: "domcontentloaded", timeout: 30000 });
  const links = page.locator("#app-nav a, aside a, nav a").filter({ hasText: /.+/ });
  const n = Math.min(await links.count(), 8);
  for (let i = 0; i < n; i++) {
    const href = await links.nth(i).getAttribute("href");
    if (!href || !href.startsWith("/app")) continue;
    await links.nth(i).click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(300);
  }
  assertClean("nav");
});

await browser.close();

const failed = results.filter((r) => !r.ok);
const summary = {
  total: results.length,
  passed: results.filter((r) => r.ok).length,
  failed: failed.length,
  failures: failed,
  failedRequestsSample: failedRequests.slice(0, 10),
};
console.log("\n=== QA SUMMARY ===");
console.log(JSON.stringify(summary, null, 2));
process.exit(failed.length ? 1 : 0);
