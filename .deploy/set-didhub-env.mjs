#!/usr/bin/env node
/**
 * Upsert DidHub env on Render atlascall-api and trigger deploy.
 * Never replaces the full env set (that wiped DATABASE_URL).
 *
 * DidHub outbound uses SIP digest (not the REST API key):
 *   SIP_PROVIDER=didhub
 *   SIP_USERNAME / SIP_PASSWORD  (Dashboard → SIP Trunks → digest)
 *   SIP_DOMAIN=sip.didhub.io
 *   SIP_CALLER_ID=+E164 you own on DidHub
 *   DIDHUB_API_KEY=didhub_live_… (for numbers/CDRs once DidHub enables key auth)
 *
 * Usage:
 *   RENDER_API_KEY=... DIDHUB_API_KEY=... SIP_USERNAME=... SIP_PASSWORD=... SIP_CALLER_ID=+383... node .deploy/set-didhub-env.mjs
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

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status}: ${text.slice(0, 800)}`);
  return text ? JSON.parse(text) : null;
}

async function upsertEnv(k, v) {
  const body = { key: k, value: String(v) };
  try {
    await api("PUT", `${API}/env-vars/${encodeURIComponent(k)}`, body);
  } catch {
    await api("POST", `${API}/env-vars`, body);
  }
}

async function deleteEnv(k) {
  try {
    await api("DELETE", `${API}/env-vars/${encodeURIComponent(k)}`);
  } catch {
    /* missing is fine */
  }
}

async function main() {
  const listed = await api("GET", `${API}/env-vars`);
  const existing = new Set(listed.map((row) => row.envVar.key));
  if (!existing.has("DATABASE_URL")) {
    console.error(
      "Refusing to continue: DATABASE_URL is missing. Run: node .deploy/restore-database-url.mjs",
    );
    process.exit(1);
  }

  const didhubKey = (process.env.DIDHUB_API_KEY || "").trim();
  const sipUser = (process.env.SIP_USERNAME || "").trim();
  const sipPass = process.env.SIP_PASSWORD || "";
  const callerIdRaw = (process.env.SIP_CALLER_ID || "+38344425648").trim();
  const callerIdOk =
    callerIdRaw &&
    callerIdRaw !== sipUser &&
    /^\+?[1-9]\d{6,14}$/.test(callerIdRaw.replace(/[\s()-]/g, ""));
  const callerId = callerIdOk
    ? callerIdRaw.startsWith("+")
      ? callerIdRaw
      : `+${callerIdRaw.replace(/\D/g, "")}`
    : "";

  if (!didhubKey && !sipUser) {
    console.error("Need DIDHUB_API_KEY and/or SIP_USERNAME+SIP_PASSWORD");
    process.exit(1);
  }

  const pairs = {
    SIP_PROVIDER: "didhub",
    TELEPHONY_PROVIDER: "didhub",
    SIP_DOMAIN: process.env.SIP_DOMAIN || "sip.didhub.io",
    SIP_PORT: process.env.SIP_PORT || "5060",
    SIP_TRANSPORT: process.env.SIP_TRANSPORT || "tcp",
    SIP_CHANNEL_LIMIT: process.env.SIP_CHANNEL_LIMIT || "2",
    ALLOW_DEMO_NUMBERS: "false",
    ALLOW_MOCK_TELEPHONY: "false",
    APP_URL: process.env.APP_URL || "https://www.chezrelaisak.online",
  };

  if (didhubKey) pairs.DIDHUB_API_KEY = didhubKey;
  if (sipUser && sipPass) {
    // Only set when caller explicitly provided DidHub trunk digest (not leftover CommPeak env).
    if (sipUser === "9z6eosso" || (process.env.SIP_DOMAIN || "").includes("commpeak")) {
      console.error(
        "Refusing to copy CommPeak SIP_USERNAME into DidHub. Set DidHub trunk digest credentials explicitly.",
      );
      process.exit(1);
    }
    pairs.SIP_USERNAME = sipUser;
    pairs.SIP_PASSWORD = sipPass;
  }
  if (callerId) pairs.SIP_CALLER_ID = callerId;

  console.log("Upserting DidHub env keys:", Object.keys(pairs).join(", "));
  for (const [k, v] of Object.entries(pairs)) {
    await upsertEnv(k, v);
    console.log("  ok", k);
  }

  // Drop CommPeak-specific leftovers that confuse diagnostics.
  for (const stale of ["SIP_TECH_PREFIX", "SIP_ACCOUNT_NAME", "SIP_WS_URL"]) {
    if (existing.has(stale) && !process.env[stale]) {
      await deleteEnv(stale);
      console.log("  deleted", stale);
    }
  }

  if (!sipUser || !sipPass) {
    console.warn(
      "WARNING: SIP_USERNAME/PASSWORD not set — DidHub REST key alone cannot place outbound calls. Create a digest SIP trunk in DidHub dashboard and re-run.",
    );
  }

  const deploy = await api("POST", `${API}/deploys`, { clearCache: "do_not_clear" });
  console.log("Deploy triggered:", deploy?.id || deploy?.deploy?.id || "(see Render)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
