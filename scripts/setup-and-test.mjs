#!/usr/bin/env node
/**
 * One-shot local setup: Docker → migrate → seed → e2e.
 * Requires Docker Desktop running.
 */
import { spawnSync } from 'node:child_process';
import { createConnection } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    cwd: root,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    stdio: 'inherit',
    ...opts,
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function tcpOpen(port, timeoutMs = 30000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const tryOnce = () => {
      const s = createConnection({ port, host: '127.0.0.1' });
      s.on('connect', () => { s.destroy(); resolve(true); });
      s.on('error', () => {
        s.destroy();
        if (Date.now() - start > timeoutMs) resolve(false);
        else setTimeout(tryOnce, 1000);
      });
    };
    tryOnce();
  });
}

async function main() {
  console.log('\n[setup] Starting Docker Compose…');
  run('docker', ['compose', 'up', '-d']);

  console.log('[setup] Waiting for Postgres on :5432…');
  const ok = await tcpOpen(5432);
  if (!ok) {
    console.error('Postgres did not become ready. Is Docker Desktop running?');
    process.exit(1);
  }

  console.log('[setup] Running migrations…');
  run('pnpm', ['--filter', '@atlascall/api', 'run', 'db:migrate']);

  console.log('[setup] Seeding accounts…');
  run('pnpm', ['--filter', '@atlascall/api', 'run', 'db:seed']);

  console.log('[setup] Starting API in background…');
  const api = spawnSync('pnpm', ['--filter', '@atlascall/api', 'run', 'dev'], {
    cwd: root,
    shell: true,
    detached: true,
    stdio: 'ignore',
  });

  await new Promise((r) => setTimeout(r, 5000));

  console.log('[setup] Running E2E smoke tests…');
  run('node', ['scripts/e2e-test.mjs', 'http://localhost:4000']);

  console.log('\n[setup] Done. Start web with: pnpm --filter @atlascall/web run dev\n');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
