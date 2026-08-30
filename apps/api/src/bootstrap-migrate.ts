import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** apps/api — prisma schema lives here (dist/.. at runtime). */
const API_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const KNOWN_MIGRATIONS = [
  '20260830180000_init',
  '20260830200000_org_business_profile',
  '20260830220000_scripta_fields',
] as const;

function runPrisma(args: string[]): { ok: boolean; output: string } {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const result = spawnSync(npx, ['prisma', ...args], {
    cwd: API_ROOT,
    encoding: 'utf-8',
    env: process.env,
  });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  if (output.trim()) console.log(output.trim());
  return { ok: result.status === 0, output };
}

function extractFailedMigrations(output: string): string[] {
  const names: string[] = [];
  const re = /The `(\d+_[^`]+)` migration/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(output)) !== null) {
    names.push(match[1]!);
  }
  return [...new Set(names)];
}

function resolveRolledBack(names: string[]) {
  for (const name of names) {
    console.warn(`[bootstrap] P3009 — marking ${name} as rolled back…`);
    runPrisma(['migrate', 'resolve', '--rolled-back', name]);
  }
}

function markAllMigrationsApplied() {
  for (const name of KNOWN_MIGRATIONS) {
    console.log(`[bootstrap] marking migration applied: ${name}`);
    runPrisma(['migrate', 'resolve', '--applied', name]);
  }
}

function dbPushFallback(): boolean {
  console.warn('[bootstrap] migrate deploy failed — running prisma db push to sync schema…');
  const { ok } = runPrisma(['db', 'push', '--skip-generate', '--accept-data-loss']);
  if (ok) {
    markAllMigrationsApplied();
  }
  return ok;
}

/** Apply pending migrations before the HTTP server starts (Render production). */
export async function bootstrapMigrate(): Promise<void> {
  if (process.env.SKIP_MIGRATE === 'true') {
    console.log('[bootstrap] SKIP_MIGRATE=true — skipping migrations');
    return;
  }

  let { ok, output } = runPrisma(['migrate', 'deploy']);

  if (!ok && output.includes('P3009')) {
    const failed = extractFailedMigrations(output);
    resolveRolledBack(failed.length ? failed : [KNOWN_MIGRATIONS[0]]);
    ({ ok, output } = runPrisma(['migrate', 'deploy']));
  }

  if (!ok) {
    ok = dbPushFallback();
  }

  if (!ok) {
    throw new Error(
      `Database setup failed. Last output: ${output.slice(-800)}`,
    );
  }

  console.log('[bootstrap] Database schema ready.');
}
