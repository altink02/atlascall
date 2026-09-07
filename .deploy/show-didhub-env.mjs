import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const local = resolve(here, "render.local.env");
if (existsSync(local)) {
  for (const line of readFileSync(local, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2] ?? "";
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

const key = process.env.RENDER_API_KEY?.trim();
if (!key) {
  console.error("no RENDER_API_KEY");
  process.exit(1);
}

const SERVICE_ID = "srv-daa6l795efls73dt4h2g";
const res = await fetch(`https://api.render.com/v1/services/${SERVICE_ID}/env-vars`, {
  headers: { Authorization: `Bearer ${key}` },
});
const rows = await res.json();
const want = [
  "SIP_PROVIDER",
  "TELEPHONY_PROVIDER",
  "SIP_DOMAIN",
  "SIP_USERNAME",
  "SIP_PASSWORD",
  "SIP_CALLER_ID",
  "DIDHUB_API_KEY",
  "SIP_TRANSPORT",
  "SIP_PORT",
];
for (const k of want) {
  const row = rows.find((r) => r.envVar.key === k);
  if (!row) {
    console.log(`${k}: MISSING`);
    continue;
  }
  const v = row.envVar.value || "";
  if (k.includes("PASSWORD") || k.includes("KEY")) {
    console.log(`${k}: set len=${v.length} prefix=${v.slice(0, 14)}...`);
  } else {
    console.log(`${k}: ${v}`);
  }
}

console.log("--- process SIP_USERNAME prefix ---");
console.log((process.env.SIP_USERNAME || "").slice(0, 20) || "(empty)");
