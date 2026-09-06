import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  Inject,
  Optional,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import type {
  CreateTenantDto,
  PlatformUpdateUserDto,
  ResetPasswordDto,
  UpdateOrganizationDto,
} from './dto/platform.dto.js';
import { AuthService } from '../auth/auth.service.js';
import { isOrgOperable } from '../common/org-operable.js';

const prisma = new PrismaClient();

@Injectable()
export class PlatformService {
  constructor(@Optional() @Inject(AuthService) private readonly auth?: AuthService) {}

  private assertPlatform(role: string) {
    if (role !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Platform admin only' });
    }
  }

  /** Parent must exist, be a reseller, and not create cycles. */
  private async assertValidParent(orgId: string | null, parentId: string | null) {
    if (!parentId) return;
    if (orgId && parentId === orgId) {
      throw new BadRequestException({
        code: 'INVALID_PARENT',
        message: 'Organization cannot be its own parent',
      });
    }
    const parent = await prisma.organization.findUnique({ where: { id: parentId } });
    if (!parent) {
      throw new NotFoundException({ code: 'PARENT_NOT_FOUND', message: 'Parent organization not found' });
    }
    if (parent.orgKind !== 'reseller') {
      throw new BadRequestException({
        code: 'PARENT_NOT_RESELLER',
        message: 'Parent must be a reseller organization',
      });
    }
    if (orgId && parent.parentOrganizationId === orgId) {
      throw new BadRequestException({
        code: 'INVALID_PARENT',
        message: 'Circular parent relationship',
      });
    }
  }

  async listPendingRegistrations(role: string) {
    this.assertPlatform(role);
    const users = await prisma.user.findMany({
      where: { registrationStatus: 'pending' },
      orderBy: { createdAt: 'desc' },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            country: true,
            businessProfile: true,
            createdAt: true,
          },
        },
      },
    });

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      createdAt: u.createdAt,
      organization: u.organization,
      businessProfile: u.organization?.businessProfile ?? null,
    }));
  }

  async approveRegistration(role: string, adminId: string, userId: string) {
    this.assertPlatform(role);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    if (user.registrationStatus !== 'pending') {
      throw new BadRequestException({ code: 'NOT_PENDING', message: 'Registration is not pending' });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        active: true,
        registrationStatus: 'approved',
        approvedAt: new Date(),
        approvedById: adminId,
        rejectionReason: null,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        registrationStatus: true,
        organizationId: true,
      },
    });

    await this.logAudit(adminId, 'REGISTRATION_APPROVED', 'User', userId, { email: user.email });
    return updated;
  }

  async rejectRegistration(role: string, adminId: string, userId: string, reason: string) {
    this.assertPlatform(role);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    if (user.registrationStatus !== 'pending') {
      throw new BadRequestException({ code: 'NOT_PENDING', message: 'Registration is not pending' });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        active: false,
        registrationStatus: 'rejected',
        rejectionReason: reason,
        approvedAt: null,
        approvedById: adminId,
      },
      select: {
        id: true,
        email: true,
        name: true,
        registrationStatus: true,
        rejectionReason: true,
      },
    });

    await this.logAudit(adminId, 'REGISTRATION_REJECTED', 'User', userId, { email: user.email, reason });
    return updated;
  }

  async listOrganizations(role: string) {
    this.assertPlatform(role);
    const orgs = await prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        subscription: { select: { planCode: true, status: true } },
        wallet: { select: { balanceCents: true, reservedCents: true, currency: true } },
        _count: { select: { users: true, leads: true, childOrganizations: true } },
      },
    });

    return orgs.map((o) => ({
      id: o.id,
      name: o.name,
      legalName: o.legalName,
      slug: o.slug,
      country: o.country,
      currency: o.currency,
      contactEmail: o.contactEmail,
      contactPhone: o.contactPhone,
      billingMode: o.billingMode,
      orgKind: o.orgKind,
      parentOrganizationId: o.parentOrganizationId,
      manualSuspend: o.manualSuspend,
      suspensionReason: o.suspensionReason,
      notes: o.notes,
      minBalanceCents: o.minBalanceCents,
      lowBalanceThresholdCents: o.lowBalanceThresholdCents,
      creditLimitCents: o.creditLimitCents,
      dailySpendLimitCents: o.dailySpendLimitCents,
      monthlySpendLimitCents: o.monthlySpendLimitCents,
      businessProfile: o.businessProfile,
      createdAt: o.createdAt,
      planCode: o.subscription?.planCode ?? (o.businessProfile as any)?.planCode ?? null,
      subscriptionStatus: o.subscription?.status ?? null,
      userCount: o._count.users,
      leadCount: o._count.leads,
      childCount: o._count.childOrganizations,
      walletBalanceCents: o.wallet?.balanceCents ?? 0,
      status: o.manualSuspend || o.status === 'suspended' ? 'suspended' : o.status,
    }));
  }

  async updateOrganization(role: string, adminId: string, orgId: string, dto: UpdateOrganizationDto) {
    this.assertPlatform(role);
    const org = await prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Organization not found' });

    const status =
      dto.status ??
      (dto.manualSuspend === true
        ? 'suspended'
        : dto.manualSuspend === false
          ? 'active'
          : undefined);

    let manualSuspend = dto.manualSuspend;
    if (status === 'suspended' || status === 'archived') {
      manualSuspend = true;
    } else if (status === 'active' || status === 'trial') {
      if (dto.manualSuspend === undefined) manualSuspend = false;
    }

    if (dto.parentOrganizationId !== undefined) {
      await this.assertValidParent(orgId, dto.parentOrganizationId);
    }
    const nextKind = dto.orgKind ?? org.orgKind;
    const nextParent =
      dto.parentOrganizationId !== undefined ? dto.parentOrganizationId : org.parentOrganizationId;
    if (nextKind === 'reseller' && nextParent) {
      throw new BadRequestException({
        code: 'RESELLER_NO_PARENT',
        message: 'Reseller organizations cannot have a parent',
      });
    }

    const updated = await prisma.organization.update({
      where: { id: orgId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.legalName !== undefined ? { legalName: dto.legalName } : {}),
        ...(manualSuspend !== undefined ? { manualSuspend } : {}),
        ...(status !== undefined ? { status } : {}),
        ...(dto.billingMode !== undefined ? { billingMode: dto.billingMode } : {}),
        ...(dto.contactEmail !== undefined ? { contactEmail: dto.contactEmail } : {}),
        ...(dto.contactPhone !== undefined ? { contactPhone: dto.contactPhone } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.suspensionReason !== undefined ? { suspensionReason: dto.suspensionReason } : {}),
        ...(dto.minBalanceCents !== undefined ? { minBalanceCents: dto.minBalanceCents } : {}),
        ...(dto.lowBalanceThresholdCents !== undefined
          ? { lowBalanceThresholdCents: dto.lowBalanceThresholdCents }
          : {}),
        ...(dto.creditLimitCents !== undefined ? { creditLimitCents: dto.creditLimitCents } : {}),
        ...(dto.dailySpendLimitCents !== undefined
          ? { dailySpendLimitCents: dto.dailySpendLimitCents }
          : {}),
        ...(dto.monthlySpendLimitCents !== undefined
          ? { monthlySpendLimitCents: dto.monthlySpendLimitCents }
          : {}),
        ...(dto.orgKind !== undefined ? { orgKind: dto.orgKind } : {}),
        ...(dto.parentOrganizationId !== undefined
          ? { parentOrganizationId: dto.parentOrganizationId }
          : {}),
        ...(dto.recordingRetentionDays !== undefined
          ? {
              recordingRetentionDays: Math.min(
                3650,
                Math.max(1, Math.floor(dto.recordingRetentionDays)),
              ),
            }
          : {}),
      },
    });

    if (dto.planCode) {
      await prisma.subscription.upsert({
        where: { organizationId: orgId },
        create: {
          organizationId: orgId,
          planCode: dto.planCode,
          status: 'active',
        },
        update: { planCode: dto.planCode },
      });
    }

    await this.logAudit(adminId, 'ORG_UPDATED', 'Organization', orgId, dto as Record<string, unknown>);

    const wasOperable = isOrgOperable(org);
    const nowOperable = isOrgOperable(updated);
    if (wasOperable && !nowOperable && this.auth) {
      const revoked = await this.auth.revokeOrganizationAccess(orgId);
      await this.logAudit(adminId, 'ORG_ACCESS_REVOKED', 'Organization', orgId, revoked);
    }

    return updated;
  }

  async listAllUsers(role: string) {
    this.assertPlatform(role);
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
      },
    });

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      active: u.active,
      registrationStatus: u.registrationStatus,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
      organizationId: u.organizationId,
      organization: u.organization,
      rejectionReason: u.rejectionReason,
    }));
  }

  async updateUser(role: string, adminId: string, userId: string, dto: PlatformUpdateUserDto) {
    this.assertPlatform(role);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });

    if (dto.email && dto.email !== user.email) {
      const existing = await prisma.user.findUnique({ where: { email: dto.email } });
      if (existing) {
        throw new BadRequestException({ code: 'EMAIL_EXISTS', message: 'Email already in use' });
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        registrationStatus: true,
        organizationId: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    await this.logAudit(adminId, 'USER_UPDATED', 'User', userId, dto as Record<string, unknown>);
    return updated;
  }

  async resetUserPassword(role: string, adminId: string, userId: string, dto: ResetPasswordDto) {
    this.assertPlatform(role);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash, failedLogins: 0, lockedUntil: null, refreshTokenHash: null },
    });

    await this.logAudit(adminId, 'PASSWORD_RESET', 'User', userId, { email: user.email });
    return { success: true, userId, email: user.email };
  }

  async forceLogout(role: string, adminId: string, userId: string) {
    this.assertPlatform(role);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    await prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null },
    });
    await this.logAudit(adminId, 'FORCE_LOGOUT', 'User', userId, { email: user.email });
    return { success: true, userId };
  }

  /**
   * Support impersonation: short-lived access token only (no refresh).
   * Token includes impersonatorId for audit + dangerous-action blocking.
   */
  async impersonate(role: string, adminId: string, targetUserId: string) {
    this.assertPlatform(role);
    if (adminId === targetUserId) {
      throw new BadRequestException({
        code: 'INVALID_TARGET',
        message: 'Cannot impersonate yourself.',
      });
    }
    const [admin, target] = await Promise.all([
      prisma.user.findUnique({ where: { id: adminId } }),
      prisma.user.findUnique({ where: { id: targetUserId } }),
    ]);
    if (!admin || admin.role !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Platform admin required' });
    }
    if (!target || !target.active) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Target user not found or inactive' });
    }
    if (target.role === 'PLATFORM_SUPER_ADMIN') {
      throw new BadRequestException({
        code: 'INVALID_TARGET',
        message: 'Cannot impersonate another platform admin.',
      });
    }

    const { sign } = await import('../auth/jwt-lib.js');
    const { getJwtSecret } = await import('../auth/jwt-config.js');
    const accessToken = sign(
      {
        sub: target.id,
        email: target.email,
        role: target.role,
        orgId: target.organizationId,
        impersonatorId: adminId,
      },
      getJwtSecret(),
      { expiresIn: '20m' },
    );

    await this.logAudit(adminId, 'IMPERSONATION_START', 'User', target.id, {
      targetEmail: target.email,
      targetRole: target.role,
      organizationId: target.organizationId,
    });

    return {
      accessToken,
      expiresInSec: 20 * 60,
      user: {
        id: target.id,
        email: target.email,
        name: target.name,
        role: target.role,
        organizationId: target.organizationId,
      },
      impersonatorId: adminId,
    };
  }

  async createTenant(role: string, adminId: string, dto: CreateTenantDto) {
    this.assertPlatform(role);

    const existing = await prisma.user.findUnique({ where: { email: dto.adminEmail } });
    if (existing) {
      throw new BadRequestException({ code: 'EMAIL_EXISTS', message: 'Email already registered' });
    }

    const slugTaken = await prisma.organization.findUnique({ where: { slug: dto.slug } });
    if (slugTaken) {
      throw new BadRequestException({ code: 'SLUG_EXISTS', message: 'Slug already in use' });
    }

    const orgKind = dto.orgKind ?? 'customer';
    const parentOrganizationId = dto.parentOrganizationId ?? null;
    if (orgKind === 'reseller' && parentOrganizationId) {
      throw new BadRequestException({
        code: 'RESELLER_NO_PARENT',
        message: 'Reseller organizations cannot have a parent',
      });
    }
    await this.assertValidParent(null, parentOrganizationId);

    const passwordHash = await bcrypt.hash(dto.adminPassword, 12);

    const org = await prisma.organization.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        country: dto.country,
        billingMode: dto.billingMode,
        status: 'active',
        orgKind,
        parentOrganizationId,
        businessProfile: {
          planCode: dto.planCode,
          provisionedBy: adminId,
          provisionedAt: new Date().toISOString(),
        },
      },
    });

    await prisma.subscription.create({
      data: {
        organizationId: org.id,
        planCode: dto.planCode,
        status: 'active',
        seatsUsed: 1,
      },
    });

    await prisma.wallet.create({
      data: {
        organizationId: org.id,
        currency: 'EUR',
        balanceCents: dto.initialBalanceCents ?? 0,
      },
    });

    if ((dto.initialBalanceCents ?? 0) > 0) {
      const wallet = await prisma.wallet.findUniqueOrThrow({ where: { organizationId: org.id } });
      await prisma.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: 'TOPUP',
          amountCents: dto.initialBalanceCents,
          balanceBeforeCents: 0,
          balanceAfterCents: dto.initialBalanceCents,
          description: 'Initial balance on tenant create',
          createdById: adminId,
          idempotencyKey: `tenant-create-topup:${org.id}`,
        },
      });
    }

    const user = await prisma.user.create({
      data: {
        email: dto.adminEmail,
        name: dto.adminName,
        passwordHash,
        role: 'TENANT_ADMIN',
        organizationId: org.id,
        active: true,
        registrationStatus: 'approved',
        approvedAt: new Date(),
        approvedById: adminId,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        organizationId: true,
      },
    });

    await this.logAudit(adminId, 'TENANT_CREATED', 'Organization', org.id, {
      slug: dto.slug,
      adminEmail: dto.adminEmail,
      planCode: dto.planCode,
      billingMode: dto.billingMode,
    });

    return { organization: org, admin: user };
  }

  async createUser(role: string, adminId: string, dto: import('./dto/platform.dto.js').PlatformCreateUserDto) {
    this.assertPlatform(role);
    const { UsersService } = await import('../users/users.service.js');
    const { EntitlementService } = await import('../billing/entitlement.service.js');
    const entitlements = new EntitlementService();
    const users = new UsersService(entitlements);
    const created = await users.create('PLATFORM_SUPER_ADMIN', null, dto);
    await this.logAudit(adminId, 'USER_CREATED', 'User', created.id, {
      email: created.email,
      role: created.role,
      organizationId: created.organizationId,
    });
    return created;
  }

  async listQuotas(role: string, orgId: string) {
    this.assertPlatform(role);
    const { EntitlementService } = await import('../billing/entitlement.service.js');
    return new EntitlementService().listQuotas(orgId);
  }

  async setQuotaOverride(
    role: string,
    adminId: string,
    orgId: string,
    dto: import('./dto/platform.dto.js').QuotaOverrideDto,
  ) {
    this.assertPlatform(role);
    const { EntitlementService } = await import('../billing/entitlement.service.js');
    const row = await new EntitlementService().setOverride(orgId, dto.resource, dto.limitValue);
    await this.logAudit(adminId, 'QUOTA_OVERRIDE', 'Organization', orgId, dto as Record<string, unknown>);
    return row;
  }

  async grantPackageMinutes(
    role: string,
    adminId: string,
    orgId: string,
    dto: import('./dto/platform.dto.js').GrantPackageDto,
  ) {
    this.assertPlatform(role);
    const org = await prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Organization not found' });
    const { EntitlementService } = await import('../billing/entitlement.service.js');
    const row = await new EntitlementService().grantPackageMinutes({
      organizationId: orgId,
      label: dto.label,
      minutes: dto.minutes,
      ...(dto.destinationScope !== undefined ? { destinationScope: dto.destinationScope } : {}),
      ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
    });
    await this.logAudit(adminId, 'PACKAGE_GRANTED', 'PackageMinuteBucket', row.id, {
      organizationId: orgId,
      ...dto,
    });
    return row;
  }

  async platformOverview(role: string) {
    this.assertPlatform(role);
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const [
      customerCount,
      suspendedCount,
      adminCount,
      agentCount,
      callsToday,
      wallets,
      lowBalance,
      recentUsers,
      recentTxns,
    ] = await Promise.all([
      prisma.organization.count(),
      prisma.organization.count({
        where: { OR: [{ manualSuspend: true }, { status: { in: ['suspended', 'archived'] } }] },
      }),
      prisma.user.count({ where: { role: 'TENANT_ADMIN', active: true } }),
      prisma.user.count({ where: { role: 'AGENT', active: true } }),
      prisma.call.count({ where: { startedAt: { gte: start } } }),
      prisma.wallet.aggregate({ _sum: { balanceCents: true } }),
      prisma.wallet.findMany({
        where: { balanceCents: { lte: 500 } },
        take: 10,
        include: { organization: { select: { id: true, name: true, slug: true } } },
      }),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          organization: { select: { name: true } },
        },
      }),
      prisma.walletTransaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { wallet: { include: { organization: { select: { name: true } } } } },
      }),
    ]);

    const answeredToday = await prisma.call.count({
      where: { startedAt: { gte: start }, status: { in: ['answered', 'completed'] } },
    });
    const failedToday = await prisma.call.count({
      where: { startedAt: { gte: start }, status: 'failed' },
    });
    const revenueToday = await prisma.walletTransaction.aggregate({
      where: { type: 'CALL_CHARGE', createdAt: { gte: start } },
      _sum: { amountCents: true },
    });

    return {
      customers: { total: customerCount, suspended: suspendedCount, active: customerCount - suspendedCount },
      users: { admins: adminCount, agents: agentCount },
      callsToday: { total: callsToday, answered: answeredToday, failed: failedToday },
      wallet: {
        totalBalanceCents: wallets._sum.balanceCents ?? 0,
        lowBalance: lowBalance.map((w) => ({
          organizationId: w.organizationId,
          name: w.organization.name,
          balanceCents: w.balanceCents,
        })),
      },
      revenueTodayCents: Math.abs(revenueToday._sum.amountCents ?? 0),
      recentUsers,
      recentBilling: recentTxns.map((t) => ({
        id: t.id,
        type: t.type,
        amountCents: t.amountCents,
        organizationName: t.wallet.organization.name,
        description: t.description,
        createdAt: t.createdAt,
      })),
    };
  }

  private async logAudit(
    userId: string,
    action: string,
    entityType: string,
    entityId: string,
    details: Record<string, unknown>,
  ) {
    try {
      const admin = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      if (!admin) return;
      await prisma.auditLog.create({
        data: {
          userId,
          userEmail: admin.email,
          organizationId: (details.organizationId as string | undefined) ?? null,
          action,
          entityType,
          entityId,
          details: details as any,
        },
      });
    } catch {
      /* non-critical */
    }
  }
}
