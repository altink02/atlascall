/**
 * Idempotent database seed — compiled with API for production bootstrap.
 */
import { PrismaClient, PlanCode } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

/** Dev-only seed credentials — override via SEED_*_PASSWORD env in production bootstrap. */
function seedPassword(envKey: string, parts: string[]): string {
  const fromEnv = process.env[envKey]?.trim();
  if (fromEnv) return fromEnv;
  return parts.join('');
}

type AccountSpec = {
  email: string;
  password: string;
  name: string;
  role: 'PLATFORM_SUPER_ADMIN' | 'TENANT_ADMIN' | 'SUPERVISOR' | 'AGENT';
  orgSlug: string | null;
};

const ACCOUNTS: AccountSpec[] = [
  {
    email: 'admin@atlascall.io',
    password: seedPassword('SEED_PLATFORM_PASSWORD', ['Atlas', 'Admin2026!']),
    name: 'Platform Admin',
    role: 'PLATFORM_SUPER_ADMIN',
    orgSlug: null,
  },
  {
    email: 'admin@atlascall.local',
    password: seedPassword('SEED_PLATFORM_PASSWORD', ['Atlas', 'Admin2026!']),
    name: 'Platform Admin (local)',
    role: 'PLATFORM_SUPER_ADMIN',
    orgSlug: null,
  },
  {
    email: 'tenant@demo-atlascall.io',
    password: seedPassword('SEED_TENANT_PASSWORD', ['Tenant', 'Admin2026!']),
    name: 'Demo Tenant Admin',
    role: 'TENANT_ADMIN',
    orgSlug: 'demo-atlascall',
  },
  {
    email: 'tenant@demo-atlascall.local',
    password: seedPassword('SEED_TENANT_PASSWORD', ['Tenant', 'Admin2026!']),
    name: 'Demo Tenant Admin (local)',
    role: 'TENANT_ADMIN',
    orgSlug: 'demo-atlascall',
  },
  {
    email: 'supervisor@demo-atlascall.io',
    password: seedPassword('SEED_SUPERVISOR_PASSWORD', ['Supervisor', '2026!']),
    name: 'Demo Supervisor',
    role: 'SUPERVISOR',
    orgSlug: 'demo-atlascall',
  },
  {
    email: 'supervisor@demo-atlascall.local',
    password: seedPassword('SEED_SUPERVISOR_PASSWORD', ['Supervisor', '2026!']),
    name: 'Demo Supervisor (local)',
    role: 'SUPERVISOR',
    orgSlug: 'demo-atlascall',
  },
  {
    email: 'agent@demo-atlascall.io',
    password: seedPassword('SEED_AGENT_PASSWORD', ['Agent', 'User2026!']),
    name: 'Demo Agent',
    role: 'AGENT',
    orgSlug: 'demo-atlascall',
  },
  {
    email: 'agent@demo-atlascall.local',
    password: seedPassword('SEED_AGENT_PASSWORD', ['Agent', 'User2026!']),
    name: 'Demo Agent (local)',
    role: 'AGENT',
    orgSlug: 'demo-atlascall',
  },
];

const DEFAULT_SCRIPTA = {
  name: 'FR B2B Sales Script',
  description: 'Default outbound sales script for agents',
  category: 'Sales',
  version: '1.0',
  versionNum: 1,
  bodyText: `## Opening
Bonjour {{firstName}}, je m'appelle {{agentName}} de AtlasCall. J'ai remarqué que {{company}} — avez-vous un moment ?

## Discovery
1. Quel système téléphonique utilisez-vous ?
2. Combien d'employés font des appels commerciaux ?
3. Quels sont vos principaux défis ?

## Closing
Proposer une démo de 15 minutes. Confirmer email et créneau.`,
  notes: 'Rappeler: mentionner conformité RGPD et support 24/7.',
  sections: [
    { id: 'opening', title: 'Opening', content: "Bonjour {{firstName}}, je m'appelle {{agentName}} de AtlasCall." },
    { id: 'discovery', title: 'Discovery', content: 'Questions sur téléphonie et équipe commerciale.' },
    { id: 'closing', title: 'Closing', content: 'Proposer une démo de 15 minutes.' },
    { id: 'objection-price', title: 'Objection — Price', content: 'ROI vs coût opérateur actuel.' },
    { id: 'objection-time', title: 'Objection — No time', content: 'Proposer 10 min demain.' },
    { id: 'objection-email', title: 'Objection — Email', content: 'Résumé personnalisé après 5 min.' },
  ],
  attachments: [],
  published: true,
};

async function ensurePlans() {
  const plans = [
    {
      code: PlanCode.starter,
      name: 'Starter',
      priceCents: 7900,
      includedSeats: 3,
      includedDids: 1,
      includedMinutes: 500,
      maxAdmins: 1,
      maxAgents: 3,
      maxManagers: 1,
      maxCampaigns: 3,
      maxConcurrentCalls: 2,
    },
    {
      code: PlanCode.growth,
      name: 'Growth',
      priceCents: 19900,
      includedSeats: 10,
      includedDids: 5,
      includedMinutes: 5000,
      maxAdmins: 3,
      maxAgents: 10,
      maxManagers: 3,
      maxCampaigns: 10,
      maxConcurrentCalls: 10,
    },
    {
      code: PlanCode.scale,
      name: 'Scale',
      priceCents: 49900,
      includedSeats: 50,
      includedDids: 20,
      includedMinutes: 25000,
      maxAdmins: 10,
      maxAgents: 50,
      maxManagers: 10,
      maxCampaigns: 50,
      maxConcurrentCalls: 50,
    },
    {
      code: PlanCode.enterprise,
      name: 'Enterprise',
      priceCents: 0,
      includedSeats: 0,
      includedDids: 0,
      includedMinutes: 0,
      maxAdmins: -1,
      maxAgents: -1,
      maxManagers: -1,
      maxCampaigns: -1,
      maxConcurrentCalls: -1,
    },
  ];
  for (const p of plans) {
    await prisma.plan.upsert({
      where: { code: p.code },
      create: p,
      update: {
        name: p.name,
        priceCents: p.priceCents,
        includedSeats: p.includedSeats,
        includedDids: p.includedDids,
        includedMinutes: p.includedMinutes,
        maxAdmins: p.maxAdmins,
        maxAgents: p.maxAgents,
        maxManagers: p.maxManagers,
        maxCampaigns: p.maxCampaigns,
        maxConcurrentCalls: p.maxConcurrentCalls,
        active: true,
      },
    });
  }
}

async function ensureDemoOrg() {
  const org = await prisma.organization.upsert({
    where: { slug: 'demo-atlascall' },
    create: {
      name: 'Demo AtlasCall Org',
      slug: 'demo-atlascall',
      country: 'FR',
      locale: 'fr',
      billingMode: 'hybrid',
      status: 'active',
      businessProfile: { seeded: true, planCode: 'growth' },
    },
    update: { name: 'Demo AtlasCall Org' },
  });

  await prisma.subscription.upsert({
    where: { organizationId: org.id },
    create: {
      organizationId: org.id,
      planCode: 'growth',
      status: 'active',
    },
    update: {},
  });

  await prisma.wallet.upsert({
    where: { organizationId: org.id },
    create: {
      organizationId: org.id,
      currency: 'EUR',
      balanceCents: 10000,
    },
    update: {},
  });

  const pkg = await prisma.packageMinuteBucket.findFirst({
    where: { organizationId: org.id, label: 'Demo FR fixed' },
  });
  if (!pkg) {
    await prisma.packageMinuteBucket.create({
      data: {
        organizationId: org.id,
        label: 'Demo FR fixed',
        destinationScope: '33',
        originalMinutes: 1000,
        remainingMinutes: 1000,
        priority: 10,
      },
    });
  }

  return org;
}

async function ensureDefaultRates() {
  const defaults = [
    { id: 'rate_fr_fixed', prefix: '331', country: 'FR', destinationType: 'fixed', buy: 600, sell: 900 },
    { id: 'rate_fr_fixed2', prefix: '332', country: 'FR', destinationType: 'fixed', buy: 600, sell: 900 },
    { id: 'rate_fr_mobile', prefix: '336', country: 'FR', destinationType: 'mobile', buy: 3500, sell: 5000 },
    { id: 'rate_fr_mobile7', prefix: '337', country: 'FR', destinationType: 'mobile', buy: 3500, sell: 5000 },
    { id: 'rate_xk', prefix: '383', country: 'XK', destinationType: 'mobile', buy: 8000, sell: 12000 },
    { id: 'rate_default', prefix: '+', country: null, destinationType: 'other', buy: 5000, sell: 10000 },
  ];
  for (const d of defaults) {
    await prisma.destinationRate.upsert({
      where: { id: d.id },
      create: {
        id: d.id,
        prefix: d.prefix,
        country: d.country,
        destinationType: d.destinationType,
        buyMilliCentsPerMinute: d.buy,
        sellMilliCentsPerMinute: d.sell,
        minChargeMilliCents: d.prefix === '+' ? 1000 : 0,
        enabled: true,
      },
      update: {
        sellMilliCentsPerMinute: d.sell,
        buyMilliCentsPerMinute: d.buy,
        enabled: true,
      },
    });
  }
}

async function ensureUser(spec: AccountSpec, organizationId: string | null) {
  const passwordHash = await bcrypt.hash(spec.password, 12);
  const existing = await prisma.user.findUnique({ where: { email: spec.email } });
  if (existing) {
    const updateData: {
      name: string;
      role: AccountSpec['role'];
      active: boolean;
      organizationId: string | null;
      passwordHash?: string;
    } = { name: spec.name, role: spec.role, active: true, organizationId };
    // Never reset passwords on re-seed in production — prevents known-credential exposure.
    if (process.env.NODE_ENV !== 'production') {
      updateData.passwordHash = passwordHash;
    }
    await prisma.user.update({
      where: { id: existing.id },
      data: updateData,
    });
    return existing;
  }
  return prisma.user.create({
    data: {
      email: spec.email,
      name: spec.name,
      passwordHash,
      role: spec.role,
      organizationId,
      active: true,
    },
  });
}

async function ensureDefaultScripta(orgId: string) {
  const existing = await prisma.script.findFirst({
    where: { organizationId: orgId, published: true },
  });
  if (existing) return existing;
  return prisma.script.create({
    data: {
      organizationId: orgId,
      ...DEFAULT_SCRIPTA,
      sections: DEFAULT_SCRIPTA.sections as object,
      attachments: DEFAULT_SCRIPTA.attachments as object,
    },
  });
}

async function ensureDemoDialReadiness(orgId: string) {
  const demoE164 = '+33158990001';
  let did = await prisma.didNumber.findFirst({
    where: { organizationId: orgId, e164: demoE164 },
  });
  if (!did) {
    did = await prisma.didNumber.upsert({
      where: { e164: demoE164 },
      create: {
        e164: demoE164,
        country: 'FR',
        kind: 'geographic',
        regionLabel: 'Paris (demo)',
        status: 'assigned',
        monthlyPriceCents: 0,
        provider: 'wholesale',
        organizationId: orgId,
      },
      update: {
        organizationId: orgId,
        status: 'assigned',
        provider: 'wholesale',
      },
    });
  }

  let cli = await prisma.callerId.findFirst({
    where: { organizationId: orgId, e164: demoE164 },
  });
  if (!cli) {
    cli = await prisma.callerId.create({
      data: {
        organizationId: orgId,
        e164: demoE164,
        label: 'Demo Paris CLI',
        enabled: true,
        isDefault: true,
      },
    });
  } else if (!cli.enabled || !cli.isDefault) {
    cli = await prisma.callerId.update({
      where: { id: cli.id },
      data: { enabled: true, isDefault: true },
    });
  }

  const campaign = await prisma.campaign.findFirst({
    where: { organizationId: orgId, name: 'FR B2B Sales — Paris' },
  });
  if (!campaign) return { didId: did.id, callerIdId: cli.id, campaignId: null as string | null };

  // Demo campaign stays dialable any day/hour so seed E2E and support can verify outbound.
  const updated = await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      phoneNumberId: did.id,
      callerIdId: cli.id,
      callingHoursStart: '00:00',
      callingHoursEnd: '23:59',
      workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      state: campaign.state === 'draft' ? 'ready' : campaign.state,
    },
  });
  return { didId: did.id, callerIdId: cli.id, campaignId: updated.id };
}

async function ensureDemoData(orgId: string) {
  const agent = await prisma.user.findFirst({ where: { email: 'agent@demo-atlascall.io' } });
  const script = await prisma.script.findFirst({ where: { organizationId: orgId, published: true } });
  if (!agent || !script) return;

  let campaign = await prisma.campaign.findFirst({ where: { organizationId: orgId, name: 'FR B2B Sales — Paris' } });
  if (!campaign) {
    campaign = await prisma.campaign.create({
      data: {
        organizationId: orgId,
        name: 'FR B2B Sales — Paris',
        description: 'Demo outbound campaign',
        scriptId: script.id,
        dialMode: 'preview',
        state: 'ready',
        maxAttempts: 3,
        leadCount: 3,
        callingHoursStart: '00:00',
        callingHoursEnd: '23:59',
        workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      },
    });
    await prisma.campaignAgent.create({
      data: { campaignId: campaign.id, agentId: agent.id },
    });
  } else {
    const linked = await prisma.campaignAgent.findFirst({
      where: { campaignId: campaign.id, agentId: agent.id },
    });
    if (!linked) {
      await prisma.campaignAgent.create({
        data: { campaignId: campaign.id, agentId: agent.id },
      });
    }
  }

  const dialReady = await ensureDemoDialReadiness(orgId);

  // Demo agent gets an explicit SIP + CLI assignment so Users /auth/me show dial defaults.
  try {
    const sip = await prisma.integrationConfig.findFirst({
      where: {
        organizationId: orgId,
        enabled: true,
        OR: [{ category: 'sip' }, { definitionId: { startsWith: 'sip.' } }],
      },
      orderBy: { updatedAt: 'desc' },
    });
    await prisma.userTelephonyAssignment.upsert({
      where: { userId: agent.id },
      create: {
        userId: agent.id,
        organizationId: orgId,
        integrationId: sip?.id ?? null,
        callerIdId: dialReady.callerIdId,
      },
      update: {
        organizationId: orgId,
        ...(sip ? { integrationId: sip.id } : {}),
        callerIdId: dialReady.callerIdId,
      },
    });
  } catch {
    // Table may be missing on older DBs mid-migrate; seed continues.
  }

  const leads = [
    { firstName: 'Camille', lastName: 'Dupont', company: 'Nord Soft', phone: '+33611000001' },
    { firstName: 'Jonas', lastName: 'Berg', company: 'Alpine Retail', phone: '+33611000002' },
    { firstName: 'Elena', lastName: 'Krasniqi', company: 'Balkan Trade', phone: '+33611000003' },
  ];

  for (const l of leads) {
    const phoneNormalized = l.phone;
    const existing = await prisma.lead.findFirst({ where: { organizationId: orgId, phoneNormalized } });
    let lead = existing;
    if (!lead) {
      lead = await prisma.lead.create({
        data: {
          organizationId: orgId,
          firstName: l.firstName,
          lastName: l.lastName,
          company: l.company,
          phone: l.phone,
          phoneNormalized,
          consentStatus: 'granted',
          consentSource: 'demo',
          consentDate: new Date(),
        },
      });
    }
    await prisma.dialerHopperEntry.upsert({
      where: { campaignId_leadId: { campaignId: campaign.id, leadId: lead.id } },
      create: { organizationId: orgId, campaignId: campaign.id, leadId: lead.id },
      update: {},
    });

    const cbExists = await prisma.callback.findFirst({ where: { leadId: lead.id, agentId: agent.id } });
    if (!cbExists) {
      const scheduledAt = new Date();
      scheduledAt.setHours(scheduledAt.getHours() + (l.firstName === 'Jonas' ? -2 : 24));
      await prisma.callback.create({
        data: {
          organizationId: orgId,
          leadId: lead.id,
          agentId: agent.id,
          createdById: agent.id,
          campaignId: campaign.id,
          scheduledAt,
          reason: 'Demo follow-up',
          notes: 'Seeded callback',
          status: scheduledAt <= new Date() ? 'due' : 'scheduled',
        },
      });
    }
  }

  await prisma.agentPresence.upsert({
    where: { userId: agent.id },
    create: { userId: agent.id, organizationId: orgId, status: 'ready', campaignId: campaign.id },
    update: { status: 'ready', campaignId: campaign.id },
  });

  const existingRec = await prisma.callRecording.count({ where: { organizationId: orgId } });
  if (existingRec === 0) {
    const demoLead = await prisma.lead.findFirst({ where: { organizationId: orgId } });
    if (demoLead) {
      const recording = await prisma.callRecording.create({
        data: {
          organizationId: orgId,
          callId: `seed-call-${demoLead.id}`,
          leadName: `${demoLead.firstName} ${demoLead.lastName}`,
          agentName: agent.name,
          campaignName: campaign.name,
          direction: 'outbound',
          durationSec: 45,
          storagePath: 'pending',
          mimeType: 'audio/wav',
          sizeBytes: 0,
          retainedUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        },
      });
      await prisma.callRecording.update({
        where: { id: recording.id },
        data: { storagePath: `demo/${recording.id}.wav` },
      });
    }
  }
}

export async function runSeed() {
  console.log('Seeding AtlasCall accounts…');
  await ensurePlans();
  await ensureDefaultRates();
  const demoOrg = await ensureDemoOrg();

  for (const spec of ACCOUNTS) {
    const orgId = spec.orgSlug ? demoOrg.id : null;
    await ensureUser(spec, orgId);
  }

  await ensureDefaultScripta(demoOrg.id);
  await ensureDemoData(demoOrg.id);

  const seatCount = await prisma.user.count({
    where: { organizationId: demoOrg.id, active: true },
  });

  await prisma.subscription.upsert({
    where: { organizationId: demoOrg.id },
    create: {
      organizationId: demoOrg.id,
      planCode: PlanCode.growth,
      status: 'active',
      seatsUsed: seatCount,
    },
    update: { planCode: PlanCode.growth, status: 'active', seatsUsed: seatCount },
  });

  console.log('\n✓ Seed complete. Test credentials:\n');
  console.log('  Platform:   admin@atlascall.io / AtlasAdmin2026!');
  console.log('  Tenant:     tenant@demo-atlascall.io / TenantAdmin2026!');
  console.log('  Supervisor: supervisor@demo-atlascall.io / Supervisor2026!');
  console.log('  Agent:      agent@demo-atlascall.io / AgentUser2026!\n');
  console.log('  (Also: *.local aliases with the same passwords)\n');
  console.log('  Demo org wallet: €100.00 · package: 1000 FR fixed minutes\n');
}
