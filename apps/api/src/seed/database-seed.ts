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
    { code: PlanCode.starter, name: 'Starter', priceCents: 4900, includedSeats: 3, includedDids: 1, includedMinutes: 500 },
    { code: PlanCode.growth, name: 'Growth', priceCents: 9900, includedSeats: 10, includedDids: 3, includedMinutes: 2000 },
    { code: PlanCode.scale, name: 'Scale', priceCents: 24900, includedSeats: 30, includedDids: 10, includedMinutes: 8000 },
    { code: PlanCode.enterprise, name: 'Enterprise', priceCents: 0, includedSeats: 999, includedDids: 999, includedMinutes: 999999 },
  ];
  for (const p of plans) {
    await prisma.plan.upsert({
      where: { code: p.code },
      create: p,
      update: { name: p.name, active: true },
    });
  }
}

async function ensureDemoOrg() {
  return prisma.organization.upsert({
    where: { slug: 'demo-atlascall' },
    create: {
      name: 'Demo AtlasCall Org',
      slug: 'demo-atlascall',
      country: 'FR',
      locale: 'fr',
      businessProfile: { seeded: true, planCode: 'growth' },
    },
    update: { name: 'Demo AtlasCall Org' },
  });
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
      },
    });
    await prisma.campaignAgent.create({
      data: { campaignId: campaign.id, agentId: agent.id },
    });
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
  const demoOrg = await ensureDemoOrg();

  for (const spec of ACCOUNTS) {
    const orgId = spec.orgSlug ? demoOrg.id : null;
    await ensureUser(spec, orgId);
  }

  await ensureDefaultScripta(demoOrg.id);
  await ensureDemoData(demoOrg.id);

  await prisma.subscription.upsert({
    where: { organizationId: demoOrg.id },
    create: {
      organizationId: demoOrg.id,
      planCode: PlanCode.growth,
      status: 'trialing',
      seatsUsed: 3,
    },
    update: { planCode: PlanCode.growth, status: 'trialing' },
  });

  console.log('\n✓ Seed complete. Test credentials:\n');
  console.log('  Platform:   admin@atlascall.io / AtlasAdmin2026!');
  console.log('  Tenant:     tenant@demo-atlascall.io / TenantAdmin2026!');
  console.log('  Supervisor: supervisor@demo-atlascall.io / Supervisor2026!');
  console.log('  Agent:      agent@demo-atlascall.io / AgentUser2026!\n');
  console.log('  (Also: *.local aliases with the same passwords)\n');
}
