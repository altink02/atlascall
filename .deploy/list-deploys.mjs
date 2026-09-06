#!/usr/bin/env node
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const path = resolve(here, "render.local.env");
if (existsSync(path)) {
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
const key = process.env.RENDER_API_KEY?.trim();
const API = "https://api.render.com/v1/services/srv-daa6l795efls73dt4h2g";
const list = await fetch(`${API}/deploys?limit=5`, {
  headers: { Authorization: `Bearer ${key}` },
});
const rows = await list.json();
const arr = Array.isArray(rows) ? rows : rows.value || [];
for (const row of arr) {
  const d = row.deploy || row;
  console.log(
    d.status,
    (d.commit?.id || "").slice(0, 7),
    d.id,
    (d.commit?.message || "").split("\n")[0],
  );
}
