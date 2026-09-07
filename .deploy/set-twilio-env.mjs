#!/usr/bin/env node
/**
 * Switch Render atlascall-api to Twilio trial/live REST voice.
 *
 * Prerequisites (you create these in Twilio Console — no CC for trial):
 *   1. Sign up https://www.twilio.com/try-twilio
 *   2. Copy Account SID + Auth Token
 *   3. Get a trial From number
 *   4. Verify your mobile (+383… / +377…) under Verified Caller IDs
 *
 * Usage:
 *   RENDER_API_KEY=... TWILIO_ACCOUNT_SID=ACxxx TWILIO_AUTH_TOKEN=... TWILIO_FROM_NUMBER=+1... node .deploy/set-twilio-env.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SERVICE_ID = "srv-daa6l795efls73dt4h2g";
const API = `https://api.render.com/v1/services/${SERVICE_ID}`;
const here = dirname(fileURLToPath(import.meta.url));
const API_PUBLIC = "https://atlascall-api.onrender.com";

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

const sid = (process.env.TWILIO_ACCOUNT_SID || "").trim();
const token = (process.env.TWILIO_AUTH_TOKEN || "").trim();
const from = (process.env.TWILIO_FROM_NUMBER || "").trim();
if (!sid || !token || !from) {
  console.error("Need TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER");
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
    /* ok */
  }
}

async function main() {
  const listed = await api("GET", `${API}/env-vars`);
  const existing = new Set(listed.map((row) => row.envVar.key));
  if (!existing.has("DATABASE_URL")) {
    console.error("DATABASE_URL missing — abort");
    process.exit(1);
  }

  const pairs = {
    SIP_PROVIDER: "twilio",
    TELEPHONY_PROVIDER: "twilio",
    TWILIO_ACCOUNT_SID: sid,
    TWILIO_AUTH_TOKEN: token,
    TWILIO_FROM_NUMBER: from.startsWith("+") ? from : `+${from.replace(/\D/g, "")}`,
    API_PUBLIC_URL: process.env.API_PUBLIC_URL || API_PUBLIC,
    TWILIO_TWIML_URL: process.env.TWILIO_TWIML_URL || `${API_PUBLIC}/telephony/twiml/outbound`,
    TWILIO_STATUS_CALLBACK_URL:
      process.env.TWILIO_STATUS_CALLBACK_URL || `${API_PUBLIC}/telephony/webhooks/twilio/status`,
    ALLOW_MOCK_TELEPHONY: "false",
    ALLOW_DEMO_NUMBERS: "false",
    APP_URL: process.env.APP_URL || "https://www.chezrelaisak.online",
  };

  console.log("Upserting Twilio env:", Object.keys(pairs).join(", "));
  for (const [k, v] of Object.entries(pairs)) {
    await upsertEnv(k, v);
    console.log("  ok", k);
  }

  // Avoid DidHub/CommPeak SIP digest conflicting with Twilio REST mode.
  for (const stale of ["SIP_USERNAME", "SIP_PASSWORD", "SIP_DOMAIN", "SIP_TECH_PREFIX"]) {
    if (existing.has(stale)) {
      await deleteEnv(stale);
      console.log("  deleted", stale);
    }
  }

  await api("POST", `${API}/deploys`, { clearCache: "do_not_clear" });
  console.log("Deploy triggered. After LIVE: verify TwiML GET", pairs.TWILIO_TWIML_URL);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
