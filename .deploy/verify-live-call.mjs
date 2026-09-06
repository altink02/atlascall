#!/usr/bin/env node
/**
 * Login + place + poll a real CommPeak test-call against production API.
 * Usage: node .deploy/verify-live-call.mjs [E164]
 */
const API = process.env.API_URL || "https://atlascall-api.onrender.com";
const EMAIL = process.env.SMOKE_ADMIN_EMAIL || "admin@atlascall.io";
const PASSWORD = process.env.SMOKE_ADMIN_PASSWORD || "AtlasAdmin2026!";
const DEST = process.argv[2] || process.env.TEST_DESTINATION || "+38344425648";

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

async function login() {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`login ${res.status}: ${JSON.stringify(json)}`);
  const token = json?.data?.accessToken || json?.accessToken;
  if (!token) throw new Error("login: no accessToken");
  return token;
}

async function health() {
  const res = await fetch(`${API}/health`, { cache: "no-store" });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}

async function placeCall(token) {
  const res = await fetch(`${API}/telephony/test-call`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ destination: DEST }),
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}

async function poll(token, callId) {
  for (let i = 0; i < 24; i++) {
    await sleep(2500);
    const res = await fetch(`${API}/telephony/test-call/${encodeURIComponent(callId)}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    const data = json?.data ?? null;
    console.log(
      `poll[${i}] ${data?.status || "?"} detail=${data?.detail || "-"} action=${data?.diagnostic?.operatorAction || "-"}`,
    );
    const status = data?.status;
    if (
      status &&
      ["failed", "ended", "completed", "busy", "no_answer", "cancelled", "answered", "connected"].includes(
        status,
      )
    ) {
      if (status === "failed" && !data?.diagnostic) {
        const full = await fetch(`${API}/calls/${encodeURIComponent(callId)}`, {
          headers: { authorization: `Bearer ${token}` },
        });
        const fj = await full.json().catch(() => null);
        const diag = fj?.data?.diagnosticJson;
        return {
          ...data,
          status,
          detail: diag?.message || data?.detail,
          diagnostic: diag || null,
        };
      }
      return data;
    }
  }
  return null;
}

async function main() {
  console.log("API", API);
  console.log("DEST", DEST);
  const h = await health();
  console.log("health", h.status, h.json?.status || h.json);
  const tel = (h.json?.components || []).find((c) => String(c.name || "").startsWith("telephony"));
  if (tel) console.log("telephony component", tel);

  const token = await login();
  console.log("login ok");

  const placed = await placeCall(token);
  console.log("place HTTP", placed.status);
  console.log(JSON.stringify(placed.json, null, 2));
  const data = placed.json?.data ?? placed.json;
  const callId = data?.callId || data?.providerCallId;
  if (!callId) {
    console.error("FAIL: no callId");
    process.exit(1);
  }
  const final = await poll(token, callId);
  console.log("FINAL", JSON.stringify(final, null, 2));
  if (final?.status === "failed") {
    console.error("CALL FAILED (honest) — carrier/SIP issue, not app crash");
    process.exit(2);
  }
  if (!final) {
    console.error("TIMEOUT waiting for terminal status");
    process.exit(3);
  }
  console.log("CALL SIGNAL PATH OK", final.status);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
