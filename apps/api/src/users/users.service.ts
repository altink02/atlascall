import { createHash, randomBytes } from 'node:crypto';
import {
  Injectable,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
  Inject,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { can } from '@atlascall/rbac';
import type { CreateUserDto, UpdateUserDto } from './dto/users.dto.js';
import { EntitlementService } from '../billing/entitlement.service.js';
import { EmailService } from '../email/email.service.js';

const prisma = new PrismaClient();
/** Invite set-password links last longer than forgot-password (1h). */
const INVITE_TOKEN_TTL_MS = 72 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(EntitlementService) private readonly entitlements: EntitlementService,
    @Optional() @Inject(EmailService) private readonly email?: EmailService,
  ) {}

  private assertManage(userRole: string) {
    if (!can(userRole as any, 'tenant.users.manage') && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Insufficient permissions' });
    }
  }

  private webBase(): string {
    return process.env.WEB_URL ?? process.env.APP_URL ?? 'http://localhost:3000';
  }

  async list(userRole: string, userOrgId: string | null) {
    this.assertManage(userRole);
    const where =
      userRole === 'PLATFORM_SUPER_ADMIN'
        ? {}
        : userOrgId
          ? { organizationId: userOrgId }
          : { organizationId: null };

    type Row = {
      id: string;
      email: string;
      name: string;
      role: string;
      active: boolean;
      lastLoginAt: Date | null;
      createdAt: Date;
      organizationId: string | null;
      telephonyAssignment?: { integrationId: string | null; callerIdId: string | null } | null;
    };

    let users: Row[] = [];
    try {
      users = await prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          active: true,
          lastLoginAt: true,
          createdAt: true,
          organizationId: true,
          telephonyAssignment: {
            select: {
              integrationId: true,
              callerIdId: true,
            },
          },
        },
      });
    } catch {
      users = await prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          active: true,
          lastLoginAt: true,
          createdAt: true,
          organizationId: true,
        },
      });
    }
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      active: u.active,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
      organizationId: u.organizationId,
      integrationId: u.telephonyAssignment?.integrationId ?? null,
      callerIdId: u.telephonyAssignment?.callerIdId ?? null,
      status: u.active ? (u.lastLoginAt ? 'active' : 'invited') : 'offline',
    }));
  }

  async create(userRole: string, userOrgId: string | null, dto: CreateUserDto) {
    this.assertManage(userRole);

    const inviteByEmail = Boolean(dto.inviteByEmail);
    if (inviteByEmail && !this.email?.isConfigured()) {
      throw new ServiceUnavailableException({
        code: 'EMAIL_NOT_CONFIGURED',
        message:
          'Email invite requires SMTP. Enable email.smtp under Integrations (host + fromAddress), or create the user with a password instead.',
      });
    }

    const targetOrgId =
      userRole === 'PLATFORM_SUPER_ADMIN' ? (dto.organizationId ?? userOrgId) : userOrgId;

    if (!targetOrgId) {
      throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new BadRequestException({ code: 'EMAIL_EXISTS', message: 'Email already registered' });
    }

    if (userRole !== 'PLATFORM_SUPER_ADMIN' && dto.role === 'TENANT_ADMIN') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have permission to create tenant admins in this tenant.',
      });
    }

    const org = await prisma.organization.findUnique({ where: { id: targetOrgId } });
    if (!org) {
      throw new BadRequestException({ code: 'ORG_NOT_FOUND', message: 'Organization not found' });
    }
    const { assertOrgOperableMutation } = await import('../common/org-operable.js');
    assertOrgOperableMutation(org);

    await this.entitlements.assertCanCreateUser(targetOrgId, dto.role);

    const inviteToken = inviteByEmail ? randomBytes(32).toString('base64url') : null;
    const passwordSource =
      inviteByEmail && !dto.password
        ? randomBytes(32).toString('base64url')
        : (dto.password as string);
    const passwordHash = await bcrypt.hash(passwordSource, 12);

    const user = await prisma.user.create({
      data: {
        email,
        name: dto.name,
        passwordHash,
        role: dto.role,
        organizationId: targetOrgId,
        ...(inviteToken
          ? {
              passwordResetTokenHash: hashToken(inviteToken),
              passwordResetExpiresAt: new Date(Date.now() + INVITE_TOKEN_TTL_MS),
            }
          : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        lastLoginAt: true,
        createdAt: true,
        organizationId: true,
      },
    });

    let inviteEmailed = false;
    if (inviteToken && this.email) {
      await this.sendInviteEmail({
        to: user.email,
        name: user.name,
        orgName: org.name,
        token: inviteToken,
      });
      inviteEmailed = true;
    }

    try {
      await prisma.auditLog.create({
        data: {
          userId: 'system',
          userEmail: 'system',
          organizationId: targetOrgId,
          action: inviteEmailed ? 'USER_INVITED' : 'USER_CREATED',
          entityType: 'User',
          entityId: user.id,
          details: { email: user.email, role: user.role, inviteEmailed },
        },
      });
    } catch {
      /* ignore */
    }

    await prisma.subscription
      .updateMany({
        where: { organizationId: targetOrgId },
        data: { seatsUsed: { increment: 1 } },
      })
      .catch(() => undefined);

    return { ...user, status: 'invited' as const, inviteEmailed };
  }

  /**
   * Resend set-password invite for users who have not logged in yet.
   * Requires SMTP; never returns the token in the API response.
   */
  async resendInvite(userRole: string, userOrgId: string | null, id: string) {
    this.assertManage(userRole);
    if (!this.email?.isConfigured()) {
      throw new ServiceUnavailableException({
        code: 'EMAIL_NOT_CONFIGURED',
        message:
          'Resend invite requires SMTP. Enable email.smtp under Integrations (host + fromAddress).',
      });
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && user.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    if (!user.active) {
      throw new BadRequestException({ code: 'USER_INACTIVE', message: 'User is inactive' });
    }
    if (user.lastLoginAt) {
      throw new BadRequestException({
        code: 'ALREADY_ACTIVE',
        message: 'User has already signed in. Use password reset instead.',
      });
    }
    if (!user.organizationId) {
      throw new BadRequestException({ code: 'NO_ORG', message: 'User has no organization' });
    }

    const org = await prisma.organization.findUnique({ where: { id: user.organizationId } });
    if (!org) {
      throw new BadRequestException({ code: 'ORG_NOT_FOUND', message: 'Organization not found' });
    }
    const { assertOrgOperableMutation } = await import('../common/org-operable.js');
    assertOrgOperableMutation(org);

    const token = randomBytes(32).toString('base64url');
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetTokenHash: hashToken(token),
        passwordResetExpiresAt: new Date(Date.now() + INVITE_TOKEN_TTL_MS),
      },
    });

    await this.sendInviteEmail({
      to: user.email,
      name: user.name,
      orgName: org.name,
      token,
    });

    try {
      await prisma.auditLog.create({
        data: {
          userId: 'system',
          userEmail: 'system',
          organizationId: user.organizationId,
          action: 'USER_INVITE_RESENT',
          entityType: 'User',
          entityId: user.id,
          details: { email: user.email },
        },
      });
    } catch {
      /* ignore */
    }

    return { ok: true as const, emailed: true };
  }

  private async sendInviteEmail(input: {
    to: string;
    name: string;
    orgName: string;
    token: string;
  }) {
    if (!this.email) {
      throw new ServiceUnavailableException({
        code: 'EMAIL_NOT_CONFIGURED',
        message: 'Email service unavailable',
      });
    }
    const link = `${this.webBase()}/reset-password?token=${encodeURIComponent(input.token)}`;
    await this.email.send({
      to: input.to,
      subject: `You're invited to ${input.orgName} on AtlasCall`,
      text: `Hi ${input.name},\n\nYou have been invited to join ${input.orgName} on AtlasCall.\nSet your password (link valid 72 hours):\n\n${link}\n\nIf you did not expect this, ignore this email.`,
      html: `<p>Hi ${escapeHtml(input.name)},</p><p>You have been invited to join <strong>${escapeHtml(input.orgName)}</strong> on AtlasCall.</p><p><a href="${link}">Set your password</a> (valid 72 hours).</p><p>If you did not expect this, ignore this email.</p>`,
    });
  }

  async update(userRole: string, userOrgId: string | null, id: string, dto: UpdateUserDto) {
    this.assertManage(userRole);
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && user.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    if (
      dto.role !== undefined &&
      userRole !== 'PLATFORM_SUPER_ADMIN' &&
      dto.role === 'TENANT_ADMIN'
    ) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Cannot elevate user to tenant admin' });
    }

    if (dto.role && dto.role !== user.role && user.organizationId) {
      await this.entitlements.assertCanCreateUser(user.organizationId, dto.role);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(dto.active !== undefined ? { active: dto.active } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.name !== undefined ? { name: dto.name } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        lastLoginAt: true,
        createdAt: true,
        organizationId: true,
      },
    });

    const touchTelephony =
      dto.integrationId !== undefined || dto.callerIdId !== undefined;
    if (touchTelephony) {
      const orgId = updated.organizationId;
      if (!orgId) {
        throw new BadRequestException({
          code: 'NO_ORG',
          message: 'User has no organization for telephony assignment',
        });
      }

      let integrationId =
        dto.integrationId === undefined
          ? undefined
          : dto.integrationId;
      let callerIdId =
        dto.callerIdId === undefined ? undefined : dto.callerIdId;

      if (integrationId) {
        const row = await prisma.integrationConfig.findUnique({
          where: { id: integrationId },
        });
        if (
          !row ||
          !row.enabled ||
          (row.organizationId !== orgId && row.organizationId !== '')
        ) {
          throw new BadRequestException({
            code: 'INVALID_INTEGRATION',
            message: 'SIP trunk not found or not available for this organization',
          });
        }
      }

      if (callerIdId) {
        const cli = await prisma.callerId.findFirst({
          where: { id: callerIdId, organizationId: orgId, enabled: true },
        });
        if (!cli) {
          throw new BadRequestException({
            code: 'INVALID_CALLER_ID',
            message: 'Caller ID not found or not enabled for this organization',
          });
        }
      }

      const existing = await prisma.userTelephonyAssignment.findUnique({
        where: { userId: id },
      });
      const nextIntegration =
        integrationId !== undefined
          ? integrationId
          : (existing?.integrationId ?? null);
      const nextCaller =
        callerIdId !== undefined ? callerIdId : (existing?.callerIdId ?? null);

      if (!nextIntegration && !nextCaller) {
        if (existing) {
          await prisma.userTelephonyAssignment.delete({ where: { userId: id } });
        }
      } else {
        await prisma.userTelephonyAssignment.upsert({
          where: { userId: id },
          create: {
            userId: id,
            organizationId: orgId,
            integrationId: nextIntegration,
            callerIdId: nextCaller,
          },
          update: {
            organizationId: orgId,
            integrationId: nextIntegration,
            callerIdId: nextCaller,
          },
        });
      }
    }

    const assignment = await prisma.userTelephonyAssignment.findUnique({
      where: { userId: id },
      select: { integrationId: true, callerIdId: true },
    });

    return {
      ...updated,
      integrationId: assignment?.integrationId ?? null,
      callerIdId: assignment?.callerIdId ?? null,
      status: updated.active ? (updated.lastLoginAt ? 'active' : 'invited') : 'offline',
    };
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
