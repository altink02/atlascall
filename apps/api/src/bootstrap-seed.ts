import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { runSeed } from './seed/database-seed.js';

const prisma = new PrismaClient();

/**
 * Keep the demo outbound campaign dialable after deploys even when full seed is off.
 * Idempotent: only touches the named demo campaign / CLI / DID.
 */
async function repairDemoOutboundIfPresent(): Promise<void> {
  const org = await prisma.organization.findFirst({ where: { slug: 'demo-atlascall' } });
  if (!org) return;

  const demoE164 = '+33158990001';
  const did = await prisma.didNumber.upsert({
    where: { e164: demoE164 },
    create: {
      e164: demoE164,
      country: 'FR',
      kind: 'geographic',
      regionLabel: 'Paris (demo)',
      status: 'assigned',
      monthlyPriceCents: 0,
      provider: 'wholesale',
      organizationId: org.id,
    },
    update: {
      organizationId: org.id,
      status: 'assigned',
      provider: 'wholesale',
    },
  });

  let cli = await prisma.callerId.findFirst({
    where: { organizationId: org.id, e164: demoE164 },
  });
  if (!cli) {
    cli = await prisma.callerId.create({
      data: {
        organizationId: org.id,
        e164: demoE164,
        label: 'Demo Paris CLI',
        enabled: true,
        isDefault: true,
      },
    });
  }

  const campaign = await prisma.campaign.findFirst({
    where: { organizationId: org.id, name: 'FR B2B Sales — Paris' },
  });
  if (!campaign) return;

  await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      phoneNumberId: did.id,
      callerIdId: cli.id,
      callingHoursStart: '00:00',
      callingHoursEnd: '23:59',
      workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      ...(campaign.state === 'draft' ? { state: 'ready' } : {}),
    },
  });

  console.log('[bootstrap] Demo dial readiness repaired (CLI/DID + 24/7 schedule).');
}

/** Run idempotent seed after deploy when SEED_ON_START=true (Render production). */
export async function bootstrapSeed(_app: INestApplication): Promise<void> {
  if (process.env.SEED_ON_START === 'true') {
    try {
      console.log('[bootstrap] SEED_ON_START=true — running database seed…');
      await runSeed();
      console.log('[bootstrap] Seed finished.');
    } catch (err) {
      console.error('[bootstrap] Seed failed (non-fatal):', err);
    }
    return;
  }

  try {
    await repairDemoOutboundIfPresent();
  } catch (err) {
    console.error('[bootstrap] Demo dial repair failed (non-fatal):', err);
  }
}
