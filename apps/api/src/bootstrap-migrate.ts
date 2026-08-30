import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** apps/api — prisma schema lives here (dist/.. at runtime). */
const API_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function runMigrateOnce(): boolean {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const result = spawnSync(npx, ['prisma', 'migrate', 'deploy'], {
    cwd: API_ROOT,
    stdio: 'inherit',
    env: process.env,
  });
  return result.status === 0;
}

/** Apply pending migrations before the HTTP server starts (Render production). */
export async function bootstrapMigrate(): Promise<void> {
  if (process.env.SKIP_MIGRATE === 'true') {
    console.log('[bootstrap] SKIP_MIGRATE=true — skipping migrations');
    return;
  }

  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`[bootstrap] prisma migrate deploy (${attempt}/${maxAttempts})…`);
    if (runMigrateOnce()) {
      console.log('[bootstrap] Database migrations applied.');
      return;
    }
    if (attempt < maxAttempts) {
      const waitMs = attempt * 3000;
      console.warn(`[bootstrap] migrate failed — retrying in ${waitMs / 1000}s…`);
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }

  throw new Error('prisma migrate deploy failed after retries — check DATABASE_URL and Render logs');
}
