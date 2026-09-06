#!/usr/bin/env node
/**
 * Fix live CommPeak dial env: TCP transport + clear From=To caller id.
 * Does not touch DATABASE_URL or SIP password.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SERVICE_ID = "srv-daa6l795efls73dt4h2g";
const API = `https://api.render.com/v1/services/${SERVICE_ID}`;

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
  console.error("missing RENDER_API_KEY");
  process.exit(1);
}

async function upsert(k, v) {
  const body = { key: k, value: String(v) };
  let res = await fetch(`${API}/env-vars/${encodeURIComponent(k)}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    res = await fetch(`${API}/env-vars`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  }
  if (!res.ok) {
    throw new Error(`upsert ${k}: ${res.status} ${await res.text()}`);
  }
  console.log("upserted", k, "=", v === "" ? "(empty)" : v);
}

await upsert("SIP_TRANSPORT", "tcp");

// Empty string is rejected by Render — delete the var so account default CLI applies.
const del = await fetch(`${API}/env-vars/${encodeURIComponent("SIP_CALLER_ID")}`, {
  method: "DELETE",
  headers: { Authorization: `Bearer ${key}` },
});
console.log("DELETE SIP_CALLER_ID", del.status);
console.log("Done. Redeploy to apply.");
