import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { runSeed } from './seed/database-seed.js';

const prisma = new PrismaClient();

/**
 * Keep the demo outbound campaign dialable after deploys even when full seed is off.
 * Idempotent: only touches the named demo campaign / CLI / DID / hopper / agents.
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
        label: 'Demo Paris CLI (not for live SIP)',
        enabled: false,
        isDefault: false,
      },
    });
  } else if (cli.enabled || cli.isDefault) {
    cli = await prisma.callerId.update({
      where: { id: cli.id },
      data: { enabled: false, isDefault: false, label: 'Demo Paris CLI (not for live SIP)' },
    });
  }

  const agent = await prisma.user.findFirst({
    where: { organizationId: org.id, email: 'agent@demo-atlascall.io', active: true },
  });
  let script = await prisma.script.findFirst({
    where: { organizationId: org.id, published: true },
  });
  if (!script) {
    script = await prisma.script.findFirst({ where: { organizationId: org.id } });
  }

  const campaign = await prisma.campaign.findFirst({
    where: { organizationId: org.id, name: 'FR B2B Sales — Paris' },
  });
  if (!campaign) return;

  const nextState =
    campaign.state === 'draft' || campaign.state === 'testing' || campaign.state === 'stopped'
      ? 'ready'
      : campaign.state;

  await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      phoneNumberId: did.id,
      callerIdId: null, // demo CLI must not be used for live SIP
      ...(script ? { scriptId: script.id } : {}),
      callingHoursStart: '00:00',
      callingHoursEnd: '23:59',
      workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      state: nextState,
    },
  });

  if (agent) {
    const linked = await prisma.campaignAgent.findFirst({
      where: { campaignId: campaign.id, agentId: agent.id },
    });
    if (!linked) {
      await prisma.campaignAgent.create({
        data: { campaignId: campaign.id, agentId: agent.id },
      });
    }
  }

  const hopperCount = await prisma.dialerHopperEntry.count({ where: { campaignId: campaign.id } });
  if (hopperCount === 0) {
    const leads = await prisma.lead.findMany({
      where: { organizationId: org.id, deletedAt: null },
      take: 10,
      orderBy: { createdAt: 'asc' },
    });
    if (leads.length) {
      await prisma.dialerHopperEntry.createMany({
        data: leads.map((lead, i) => ({
          organizationId: org.id,
          campaignId: campaign.id,
          leadId: lead.id,
          priority: i,
        })),
        skipDuplicates: true,
      });
      const count = await prisma.dialerHopperEntry.count({ where: { campaignId: campaign.id } });
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: { leadCount: count },
      });
    }
  }

  console.log('[bootstrap] Demo dial readiness repaired (CLI/DID + agents/hopper + 24/7 schedule).');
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
  }

  const allowDemoRepair =
    process.env.ALLOW_DEMO_OUTBOUND_REPAIR === 'true' ||
    process.env.SEED_ON_START === 'true' ||
    process.env.NODE_ENV !== 'production';
  if (!allowDemoRepair) {
    console.log(
      '[bootstrap] Skipping demo outbound repair (set ALLOW_DEMO_OUTBOUND_REPAIR=true or SEED_ON_START=true to enable).',
    );
    return;
  }

  try {
    await repairDemoOutboundIfPresent();
  } catch (err) {
    console.error('[bootstrap] Demo dial repair failed (non-fatal):', err);
  }
}
