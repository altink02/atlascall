import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import type {
  CreateTenantDto,
  PlatformUpdateUserDto,
  ResetPasswordDto,
  UpdateOrganizationDto,
} from './dto/platform.dto.js';

const prisma = new PrismaClient();

@Injectable()
export class PlatformService {
  private assertPlatform(role: string) {
    if (role !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Platform admin only' });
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
        _count: { select: { users: true, leads: true } },
      },
    });

    return orgs.map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      country: o.country,
      manualSuspend: o.manualSuspend,
      businessProfile: o.businessProfile,
      createdAt: o.createdAt,
      planCode: o.subscription?.planCode ?? (o.businessProfile as any)?.planCode ?? null,
      subscriptionStatus: o.subscription?.status ?? null,
      userCount: o._count.users,
      leadCount: o._count.leads,
      status: o.manualSuspend ? 'suspended' : 'active',
    }));
  }

  async updateOrganization(role: string, adminId: string, orgId: string, dto: UpdateOrganizationDto) {
    this.assertPlatform(role);
    const org = await prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Organization not found' });

    const updated = await prisma.organization.update({
      where: { id: orgId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.manualSuspend !== undefined ? { manualSuspend: dto.manualSuspend } : {}),
      },
    });

    await this.logAudit(adminId, 'ORG_UPDATED', 'Organization', orgId, dto as Record<string, unknown>);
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
      data: { passwordHash, failedLogins: 0, lockedUntil: null },
    });

    await this.logAudit(adminId, 'PASSWORD_RESET', 'User', userId, { email: user.email });
    return { success: true, userId, email: user.email };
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

    const passwordHash = await bcrypt.hash(dto.adminPassword, 12);

    const org = await prisma.organization.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        country: dto.country,
        businessProfile: {
          planCode: dto.planCode,
          provisionedBy: adminId,
          provisionedAt: new Date().toISOString(),
        },
      },
    });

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
    });

    return { organization: org, admin: user };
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
