#!/usr/bin/env node
/**
 * Keeps API (:4000) and Web (:3000) running. Restarts either process if it exits.
 * If Postgres is not reachable, starts web only and uses API_URL from apps/web/.env.local.
 * Usage: pnpm dev:stack
 */
import { spawn } from "node:child_process";
import net from "node:net";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function probePort(host, port, timeoutMs = 1200) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

function startService({ name, filter }) {
  console.log(`[dev-stack] starting ${name} (${filter})…`);

  const child = spawn("pnpm", ["--filter", filter, "dev"], {
    cwd: root,
    shell: true,
    stdio: "inherit",
    env: { ...process.env, FORCE_COLOR: "1" },
  });

  child.on("error", (err) => {
    console.error(`[dev-stack] ${name} spawn error:`, err.message);
  });

  child.on("exit", (code, signal) => {
    if (signal === "SIGTERM" || signal === "SIGINT") {
      console.log(`[dev-stack] ${name} stopped (${signal})`);
      return;
    }
    console.log(`[dev-stack] ${name} exited (code=${code ?? "?"}), restarting in 3s…`);
    setTimeout(() => startService({ name, filter }), 3000);
  });

  return child;
}

const children = [];

function shutdown() {
  console.log("\n[dev-stack] shutting down…");
  for (const child of children) {
    if (child && !child.killed) child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(0), 500);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

const postgresUp = await probePort("127.0.0.1", 5432);
const services = postgresUp
  ? [
      { name: "api", filter: "@atlascall/api" },
      { name: "web", filter: "@atlascall/web" },
    ]
  : [{ name: "web", filter: "@atlascall/web" }];

if (!postgresUp) {
  console.warn(
    "[dev-stack] Postgres not reachable on localhost:5432 — API skipped.",
  );
  console.warn(
    "[dev-stack] Web will proxy to API_URL in apps/web/.env.local (production API).",
  );
  console.warn("[dev-stack] Full local stack: docker compose up -d && pnpm dev:stack\n");
} else {
  console.log("[dev-stack] ChezRelais AK — http://localhost:3000 · API http://localhost:4000\n");
}

for (const svc of services) {
  children.push(startService(svc));
}

if (postgresUp) {
  console.log("[dev-stack] Press Ctrl+C to stop both.\n");
} else {
  console.log("[dev-stack] Press Ctrl+C to stop web.\n");
}
