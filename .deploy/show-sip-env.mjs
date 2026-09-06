#!/usr/bin/env node
/** Show SIP_* env keys on Render (values redacted except last 4 of caller id). */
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

const res = await fetch(`${API}/env-vars`, {
  headers: { Authorization: `Bearer ${key}` },
});
const rows = await res.json();
const sip = (Array.isArray(rows) ? rows : [])
  .map((r) => r.envVar || r)
  .filter((e) => /^SIP_|^TELEPHONY_PROVIDER$|^ALLOW_MOCK/.test(e.key))
  .sort((a, b) => a.key.localeCompare(b.key));

for (const e of sip) {
  let v = String(e.value ?? "");
  if (/PASSWORD|SECRET|TOKEN/i.test(e.key)) v = v ? `***${v.slice(-2)}` : "(empty)";
  else if (e.key === "SIP_CALLER_ID") v = v || "(empty — account default)";
  console.log(`${e.key}=${v}`);
}
