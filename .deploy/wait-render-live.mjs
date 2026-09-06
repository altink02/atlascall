#!/usr/bin/env node
/** Poll Render until latest deploy is live (or failed). */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SERVICE_ID = "srv-daa6l795efls73dt4h2g";
const API = `https://api.render.com/v1/services/${SERVICE_ID}`;
const here = dirname(fileURLToPath(import.meta.url));

function loadLocalEnv() {
  const path = resolve(here, "render.local.env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2] ?? "";
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

loadLocalEnv();
const key = process.env.RENDER_API_KEY?.trim();
if (!key) {
  console.error("Set RENDER_API_KEY");
  process.exit(1);
}

const want = process.argv[2] || "";
const deadline = Date.now() + 12 * 60_000;

while (Date.now() < deadline) {
  const res = await fetch(`${API}/deploys?limit=3`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  const rows = await res.json();
  const arr = Array.isArray(rows) ? rows : rows.value || [];
  const top = arr[0]?.deploy || arr[0] || {};
  const commit = (top.commit?.id || "").slice(0, 7);
  const msg = (top.commit?.message || "").split("\n")[0];
  console.log(new Date().toISOString(), top.status, top.id, commit, msg);
  if (want && commit && !commit.startsWith(want.slice(0, 7))) {
    console.log("waiting for commit", want);
  } else if (top.status === "live") {
    console.log("LIVE");
    process.exit(0);
  } else if (["build_failed", "canceled", "deactivated", "update_failed"].includes(top.status)) {
    console.error("FAILED", top.status);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 15_000));
}
console.error("TIMEOUT");
process.exit(1);
