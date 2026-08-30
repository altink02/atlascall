/**
 * Prisma CLI entry — run: pnpm --filter @atlascall/api exec prisma db seed
 */
import { PrismaClient } from '@prisma/client';
import { runSeed } from '../src/seed/database-seed.js';

const prisma = new PrismaClient();

runSeed()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
