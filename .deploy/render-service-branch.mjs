#!/usr/bin/env node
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

const cmd = process.argv[2] || "show";

if (cmd === "show") {
  const res = await fetch(API, { headers: { Authorization: `Bearer ${key}` } });
  const j = await res.json();
  console.log(
    JSON.stringify(
      {
        name: j.name,
        branch: j.branch,
        autoDeploy: j.autoDeploy,
        repo: j.repo,
        updatedAt: j.updatedAt,
      },
      null,
      2,
    ),
  );
} else if (cmd === "main") {
  const res = await fetch(API, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ branch: "main" }),
  });
  const text = await res.text();
  console.log(res.status, text.slice(0, 800));
} else if (cmd === "deploy") {
  const res = await fetch(`${API}/deploys`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ clearCache: "clear" }),
  });
  const text = await res.text();
  console.log(res.status, text.slice(0, 800));
} else {
  console.error("usage: show | main | deploy");
  process.exit(1);
}
