#!/usr/bin/env node
/**
 * Keeps API (:4000) and Web (:3000) running. Restarts either process if it exits.
 * Usage: pnpm dev:stack
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const services = [
  { name: "api", filter: "@atlascall/api", port: 4000 },
  { name: "web", filter: "@atlascall/web", port: 3000 },
];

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

const children = services.map(startService);

function shutdown() {
  console.log("\n[dev-stack] shutting down…");
  for (const child of children) {
    if (child && !child.killed) child.kill("SIGTERM");
  }
  setTimeout(() => process.exit(0), 500);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log("[dev-stack] AtlasCall front + back — http://localhost:3000 · API http://localhost:4000");
console.log("[dev-stack] Press Ctrl+C to stop both.\n");
