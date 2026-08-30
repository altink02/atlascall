import type { INestApplication } from '@nestjs/common';
import { runSeed } from './seed/database-seed.js';

/** Run idempotent seed after deploy when SEED_ON_START=true (Render production). */
export async function bootstrapSeed(_app: INestApplication): Promise<void> {
  if (process.env.SEED_ON_START !== 'true') return;
  try {
    console.log('[bootstrap] SEED_ON_START=true — running database seed…');
    await runSeed();
    console.log('[bootstrap] Seed finished.');
  } catch (err) {
    console.error('[bootstrap] Seed failed (non-fatal):', err);
  }
}
