/**
 * Idempotent seed — platform admin + demo tenant with all role types.
 * Run: pnpm --filter @atlascall/api exec prisma db seed
 */
import { PrismaClient, PlanCode } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const ACCOUNTS = {
  platformAdmin: {
    email: 'admin@atlascall.local',
    password: 'AtlasAdmin2026!',
    name: 'Platform Admin',
    role: 'PLATFORM_SUPER_ADMIN' as const,
    orgSlug: null as string | null,
  },
  tenantAdmin: {
    email: 'tenant@demo-atlascall.local',
    password: 'TenantAdmin2026!',
    name: 'Demo Tenant Admin',
    role: 'TENANT_ADMIN' as const,
    orgSlug: 'demo-atlascall',
  },
  supervisor: {
    email: 'supervisor@demo-atlascall.local',
    password: 'Supervisor2026!',
    name: 'Demo Supervisor',
    role: 'SUPERVISOR' as const,
    orgSlug: 'demo-atlascall',
  },
  agent: {
    email: 'agent@demo-atlascall.local',
    password: 'AgentUser2026!',
    name: 'Demo Agent',
    role: 'AGENT' as const,
    orgSlug: 'demo-atlascall',
  },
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

async function ensureUser(
  spec: (typeof ACCOUNTS)[keyof typeof ACCOUNTS],
  organizationId: string | null,
) {
  const passwordHash = await bcrypt.hash(spec.password, 12);
  const existing = await prisma.user.findUnique({ where: { email: spec.email } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { name: spec.name, role: spec.role, active: true, organizationId },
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

async function main() {
  console.log('Seeding AtlasCall accounts…');
  await ensurePlans();
  const demoOrg = await ensureDemoOrg();

  await ensureUser(ACCOUNTS.platformAdmin, null);
  await ensureUser(ACCOUNTS.tenantAdmin, demoOrg.id);
  await ensureUser(ACCOUNTS.supervisor, demoOrg.id);
  await ensureUser(ACCOUNTS.agent, demoOrg.id);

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
  for (const [key, acc] of Object.entries(ACCOUNTS)) {
    console.log(`  ${key}: ${acc.email} / ${acc.password} (${acc.role})`);
  }
  console.log('');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
