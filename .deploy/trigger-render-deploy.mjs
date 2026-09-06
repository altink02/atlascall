#!/usr/bin/env node
/**
 * Trigger a Render deploy for atlascall-api without rewriting env vars.
 * Usage: RENDER_API_KEY=rnd_... node .deploy/trigger-render-deploy.mjs
 * Also loads RENDER_API_KEY from process env or optional .deploy/render.local.env (gitignored).
 */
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
    const key = m[1];
    let val = m[2] ?? "";
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadLocalEnv();

const key = process.env.RENDER_API_KEY?.trim();
if (!key) {
  console.error("Set RENDER_API_KEY or add .deploy/render.local.env");
  process.exit(1);
}

async function main() {
  const res = await fetch(`${API}/deploys`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Deploy trigger failed ${res.status}: ${text}`);
  console.log("Triggered Render deploy");
  console.log(text || "(empty body)");

  const list = await fetch(`${API}/deploys?limit=3`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  const rows = await list.json();
  const arr = Array.isArray(rows) ? rows : rows.value || [];
  for (const row of arr.slice(0, 3)) {
    const d = row.deploy || row;
    console.log("-", d.status, d.id, (d.commit?.id || "").slice(0, 7), (d.commit?.message || "").split("\n")[0]);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
