import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createConnection } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

type Check = { name: string; status: "PASS" | "WARN" | "FAIL"; detail: string };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(cmd: string, args: string[]): { ok: boolean; out: string } {
  const r = spawnSync(cmd, args, {
    cwd: root,
    encoding: "utf8",
    // Trusted fixed argv only (doctor). Windows needs shell for .cmd shims.
    shell: process.platform === "win32",
    windowsHide: true,
    env: process.env,
  });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
  return { ok: r.status === 0, out: out || (r.error ? r.error.message : "") };
}

function tcpOpen(host: string, port: number, timeoutMs = 1500): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ host, port });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.on("connect", () => done(true));
    socket.on("timeout", () => done(false));
    socket.on("error", () => done(false));
  });
}

async function main(): Promise<void> {
  const checks: Check[] = [];

  const node = run("node", ["-v"]);
  checks.push({
    name: "Node.js (>=22)",
    status: node.ok && /^v(2[2-9]|[3-9]\d)/.test(node.out) ? "PASS" : "FAIL",
    detail: node.out || "node not found",
  });

  const pnpm = run("pnpm", ["-v"]);
  checks.push({
    name: "pnpm",
    status: pnpm.ok ? "PASS" : "FAIL",
    detail: pnpm.out || "pnpm not found",
  });

  const docker = run("docker", ["version", "--format", "{{.Server.Version}}"]);
  checks.push({
    name: "Docker engine",
    status: docker.ok ? "PASS" : "WARN",
    detail: docker.ok ? docker.out : "Docker not available — Compose features limited",
  });

  checks.push({
    name: "docs/RESEARCH.md",
    status: existsSync(path.join(root, "docs", "RESEARCH.md")) ? "PASS" : "FAIL",
    detail: "Architecture research document",
  });
  checks.push({
    name: "docs/ARCHITECTURE.md",
    status: existsSync(path.join(root, "docs", "ARCHITECTURE.md"))
      ? "PASS"
      : "FAIL",
    detail: "Architecture document",
  });
  checks.push({
    name: "packages/telephony",
    status: existsSync(path.join(root, "packages", "telephony", "package.json"))
      ? "PASS"
      : "FAIL",
    detail: "Telephony package present",
  });
  checks.push({
    name: "packages/compliance",
    status: existsSync(path.join(root, "packages", "compliance", "package.json"))
      ? "PASS"
      : "FAIL",
    detail: "Compliance package present",
  });

  const pg = await tcpOpen("127.0.0.1", 5432);
  checks.push({
    name: "PostgreSQL :5432",
    status: pg ? "PASS" : "WARN",
    detail: pg ? "Port open" : "Not running (start: docker compose up -d)",
  });

  const redis = await tcpOpen("127.0.0.1", 6379);
  checks.push({
    name: "Redis :6379",
    status: redis ? "PASS" : "WARN",
    detail: redis ? "Port open" : "Not running (start: docker compose up -d)",
  });

  console.log("AtlasCall Doctor\n");
  for (const c of checks) {
    const mark = c.status === "PASS" ? "✓" : c.status === "WARN" ? "!" : "✗";
    console.log(`${mark} [${c.status}] ${c.name} — ${c.detail}`);
  }

  const fails = checks.filter((c) => c.status === "FAIL").length;
  const warns = checks.filter((c) => c.status === "WARN").length;
  console.log(`\nSummary: ${fails} FAIL, ${warns} WARN, ${checks.length - fails - warns} PASS`);
  process.exit(fails > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
