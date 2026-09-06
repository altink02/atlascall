import { createHash, randomBytes } from 'node:crypto';
import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Inject,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { sign } from './jwt-lib.js';
import { getJwtSecret } from './jwt-config.js';
import type { LoginDto, RegisterDto } from './dto/auth.dto.js';
import type { RoleCode } from '@atlascall/rbac';
import { EmailService } from '../email/email.service.js';

const prisma = new PrismaClient();
const JWT_EXPIRY = '8h';

function jwtSecret(): string {
  return getJwtSecret();
}
const REFRESH_EXPIRY = 7 * 24 * 60 * 60; // 7 days in seconds
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  private redis: any = null;
  private readonly memoryRefresh = new Map<string, { userId: string; expiresAt: number }>();

  constructor(@Optional() @Inject(EmailService) private readonly email?: EmailService) {
    this.initRedis();
  }

  private async initRedis() {
    try {
      type RedisCtor = new (url: string, options?: object) => { connect(): Promise<void> };
      const Redis = (await import('ioredis')).default as unknown as RedisCtor;
      const client = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        retryStrategy: () => null,
      });
      await client.connect();
      this.redis = client;
    } catch {
      console.warn('Redis not available, using in-memory session store');
      this.redis = null;
    }
  }

  async login(dto: LoginDto, ip: string, userAgent: string) {
    const user = await prisma.user.findUnique({ where: { email: dto.email } });

    if (!user) {
      await this.recordFailedLogin(dto.email, ip);
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    // Check lockout
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minutesLeft = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new UnauthorizedException({
        code: 'ACCOUNT_LOCKED',
        message: `Account locked. Try again in ${minutesLeft} minutes.`
      });
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      await this.recordFailedLogin(dto.email, ip);
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    if (!user.active) {
      if (user.registrationStatus === 'pending') {
        throw new UnauthorizedException({
          code: 'ACCOUNT_PENDING',
          message: 'Your registration is pending platform admin approval.',
        });
      }
      if (user.registrationStatus === 'rejected') {
        throw new UnauthorizedException({
          code: 'ACCOUNT_REJECTED',
          message: user.rejectionReason || 'Your registration was not approved.',
        });
      }
      throw new UnauthorizedException({ code: 'ACCOUNT_DISABLED', message: 'Account is disabled' });
    }

    if (user.registrationStatus === 'pending') {
      throw new UnauthorizedException({
        code: 'ACCOUNT_PENDING',
        message: 'Your registration is pending platform admin approval.',
      });
    }

    if (user.registrationStatus === 'rejected') {
      throw new UnauthorizedException({
        code: 'ACCOUNT_REJECTED',
        message: user.rejectionReason || 'Your registration was not approved.',
      });
    }

    if (user.organizationId) {
      const org = await prisma.organization.findUnique({ where: { id: user.organizationId } });
      if (!org) {
        throw new UnauthorizedException({
          code: 'ORG_NOT_FOUND',
          message: 'Organization not found',
        });
      }
      const { assertOrgOperableAuth } = await import('../common/org-operable.js');
      assertOrgOperableAuth(org);
    }

    const { assertRoleAllowedDuringMaintenance } = await import(
      '../platform-settings/platform-settings.service.js'
    );
    await assertRoleAllowedDuringMaintenance(user.role);

    // Reset failed logins on successful login
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    const accessToken = sign(
      { sub: user.id, email: user.email, role: user.role, orgId: user.organizationId },
      jwtSecret(),
      { expiresIn: JWT_EXPIRY }
    );

    const refreshToken = this.generateRefreshToken();
    await this.storeRefreshToken(user.id, refreshToken);

    await this.logAudit(user.id, user.email, 'LOGIN', 'User', user.id, { ip, userAgent });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as RoleCode,
        organizationId: user.organizationId,
        active: user.active,
        lastLoginAt: user.lastLoginAt,
      },
    };
  }

  async logout(userId: string, refreshToken?: string) {
    if (this.redis && refreshToken) {
      await this.redis.del(`refresh:${refreshToken}`);
    }
    return { success: true };
  }

  async refreshAccessToken(refreshToken: string) {
    let userId: string | null = null;

    if (this.redis) {
      try {
        const stored = await this.redis.get(`refresh:${refreshToken}`);
        if (stored) userId = JSON.parse(stored).userId;
      } catch {
        /* fall back to memory store */
      }
    }

    if (!userId) {
      const mem = this.memoryRefresh.get(refreshToken);
      if (mem && mem.expiresAt > Date.now()) userId = mem.userId;
    }

    if (!userId) {
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'Invalid refresh token' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.active) {
      throw new UnauthorizedException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    }

    if (!user.refreshTokenHash || user.refreshTokenHash !== hashRefreshToken(refreshToken)) {
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'Invalid refresh token' });
    }

    if (user.organizationId) {
      const { assertOrganizationOperableAuth } = await import('../common/org-operable.js');
      await assertOrganizationOperableAuth(user.organizationId);
    }

    const { assertRoleAllowedDuringMaintenance } = await import(
      '../platform-settings/platform-settings.service.js'
    );
    await assertRoleAllowedDuringMaintenance(user.role);

    const accessToken = sign(
      { sub: user.id, email: user.email, role: user.role, orgId: user.organizationId },
      jwtSecret(),
      { expiresIn: JWT_EXPIRY },
    );
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as RoleCode,
        organizationId: user.organizationId,
      },
    };
  }

  async getMe(userId: string) {
    let user: Awaited<ReturnType<typeof prisma.user.findUnique>> & {
      organization?: { id: string; name: string; slug: string } | null;
      telephonyAssignment?: { integrationId: string | null; callerIdId: string | null } | null;
    } | null = null;

    try {
      user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          organization: { select: { id: true, name: true, slug: true } },
          telephonyAssignment: {
            select: { integrationId: true, callerIdId: true },
          },
        },
      });
    } catch {
      user = await prisma.user.findUnique({
        where: { id: userId },
        include: { organization: { select: { id: true, name: true, slug: true } } },
      });
    }
    if (!user) throw new UnauthorizedException({ code: 'USER_NOT_FOUND', message: 'User not found' });

    let telephony: {
      integrationId: string | null;
      callerIdId: string | null;
      callerIdE164: string | null;
      integrationLabel: string | null;
    } | null = null;

    if (user.organizationId) {
      try {
        const assignment = user.telephonyAssignment ?? null;
        let integrationId = assignment?.integrationId ?? null;
        let callerIdId = assignment?.callerIdId ?? null;
        let callerIdE164: string | null = null;
        let integrationLabel: string | null = null;

        if (callerIdId) {
          const cli = await prisma.callerId.findFirst({
            where: { id: callerIdId, organizationId: user.organizationId, enabled: true },
            select: { e164: true, label: true },
          });
          if (cli) callerIdE164 = cli.label ? `${cli.label} (${cli.e164})` : cli.e164;
          else callerIdId = null;
        }

        if (integrationId) {
          const trunk = await prisma.integrationConfig.findUnique({
            where: { id: integrationId },
            select: { id: true, definitionId: true, enabled: true, organizationId: true },
          });
          if (
            trunk &&
            trunk.enabled &&
            (trunk.organizationId === user.organizationId || trunk.organizationId === '')
          ) {
            integrationLabel = trunk.definitionId || trunk.id;
          } else {
            integrationId = null;
          }
        }

        if (!callerIdId) {
          const candidates = await prisma.callerId.findMany({
            where: { organizationId: user.organizationId, enabled: true },
            orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
            select: { id: true, e164: true, label: true },
            take: 20,
          });
          const defCli = candidates.find(
            (c) => c.e164 !== '+33158990001' && c.e164 !== '+33000000000',
          );
          if (defCli) {
            callerIdId = defCli.id;
            callerIdE164 = defCli.label ? `${defCli.label} (${defCli.e164})` : defCli.e164;
          }
        }
        if (!integrationId) {
          const orgTrunk = await prisma.integrationConfig.findFirst({
            where: {
              enabled: true,
              category: 'sip',
              organizationId: user.organizationId,
            },
            orderBy: { updatedAt: 'desc' },
            select: { id: true, definitionId: true },
          });
          const globalTrunk = orgTrunk
            ? null
            : await prisma.integrationConfig.findFirst({
                where: { enabled: true, category: 'sip', organizationId: '' },
                orderBy: { updatedAt: 'desc' },
                select: { id: true, definitionId: true },
              });
          const pick = orgTrunk ?? globalTrunk;
          if (pick) {
            integrationId = pick.id;
            integrationLabel = pick.definitionId || pick.id;
          }
        }

        telephony = {
          integrationId,
          callerIdId,
          callerIdE164,
          integrationLabel,
        };
      } catch {
        telephony = null;
      }
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as RoleCode,
      organizationId: user.organizationId,
      organization: user.organization,
      active: user.active,
      registrationStatus: user.registrationStatus,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      telephony,
    };
  }

  async updateProfile(userId: string, data: { name?: string | undefined; email?: string | undefined }) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException({ code: 'USER_NOT_FOUND', message: 'User not found' });

    if (data.email && data.email !== user.email) {
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing) {
        throw new BadRequestException({ code: 'EMAIL_EXISTS', message: 'Email already in use' });
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
      },
      include: { organization: { select: { id: true, name: true, slug: true } } },
    });

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role as RoleCode,
      organizationId: updated.organizationId,
      organization: updated.organization,
      active: updated.active,
      registrationStatus: updated.registrationStatus,
      lastLoginAt: updated.lastLoginAt,
      createdAt: updated.createdAt,
    };
  }

  async register(dto: RegisterDto) {
    const { assertRoleAllowedDuringMaintenance } = await import(
      '../platform-settings/platform-settings.service.js'
    );
    await assertRoleAllowedDuringMaintenance('TENANT_ADMIN');

    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PUBLIC_REGISTER !== 'true') {
      const userCount = await prisma.user.count();
      if (userCount > 0) {
        throw new BadRequestException({
          code: 'REGISTRATION_CLOSED',
          message: 'Public registration is disabled. Contact your administrator.',
        });
      }
    }

    const existing = await prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new BadRequestException({ code: 'EMAIL_EXISTS', message: 'Email already registered' });

    const passwordHash = await bcrypt.hash(dto.password, 12);

    // First user becomes PLATFORM_SUPER_ADMIN
    const userCount = await prisma.user.count();
    const role = userCount === 0 ? 'PLATFORM_SUPER_ADMIN' : 'TENANT_ADMIN';

    let orgId: string | null = null;
    const businessProfile =
      dto.firstName || dto.lastName || dto.businessLicense || dto.nationalId || dto.phone
        ? {
            firstName: dto.firstName,
            lastName: dto.lastName,
            businessLicense: dto.businessLicense,
            nationalId: dto.nationalId,
            phone: dto.phone,
            country: dto.country,
            planCode: dto.planCode,
            registeredAt: new Date().toISOString(),
          }
        : undefined;

    if (dto.organizationName || role === 'TENANT_ADMIN') {
      const baseSlug =
        dto.organizationName?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
        'org';
      const org = await prisma.organization.create({
        data: {
          name: dto.organizationName || `${dto.firstName ?? dto.name}'s Organization`,
          slug: `${baseSlug}-${Date.now()}`,
          country: dto.country ?? 'FR',
          ...(businessProfile ? { businessProfile: businessProfile as any } : {}),
        },
      });
      orgId = org.id;
    }

    const isPending = role === 'TENANT_ADMIN';

    const user = await prisma.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        passwordHash,
        role,
        organizationId: orgId,
        active: !isPending,
        registrationStatus: isPending ? 'pending' : 'approved',
        ...(isPending ? {} : { approvedAt: new Date() }),
      },
    });

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as RoleCode,
      organizationId: user.organizationId,
      pendingApproval: isPending,
      registrationStatus: user.registrationStatus,
    };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.passwordHash) throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid password' });
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid password' });
    const newHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newHash,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        refreshTokenHash: null,
      },
    });
    return { success: true };
  }

  /**
   * Request a password-reset email. Requires SMTP. Does not reveal whether the email exists
   * when SMTP is configured; returns EMAIL_NOT_CONFIGURED when mail cannot be sent.
   */
  async forgotPassword(email: string): Promise<{ ok: true; emailed: boolean }> {
    if (!this.email?.isConfigured()) {
      throw new ServiceUnavailableException({
        code: 'EMAIL_NOT_CONFIGURED',
        message:
          'Password reset email requires SMTP. Enable email.smtp under Integrations (host + fromAddress).',
      });
    }

    const normalized = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalized } });
    if (!user || !user.active || !user.passwordHash) {
      return { ok: true, emailed: false };
    }

    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashRefreshToken(token);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    });

    const webBase = process.env.WEB_URL ?? process.env.APP_URL ?? 'http://localhost:3000';
    const link = `${webBase}/reset-password?token=${encodeURIComponent(token)}`;
    await this.email.send({
      to: user.email,
      subject: 'Reset your AtlasCall password',
      text: `Reset your password using this link (valid 1 hour):\n\n${link}\n\nIf you did not request this, ignore this email.`,
      html: `<p>Reset your password using this link (valid 1 hour):</p><p><a href="${link}">${link}</a></p><p>If you did not request this, ignore this email.</p>`,
    });

    await this.logAudit(user.id, user.email, 'PASSWORD_RESET_REQUESTED', 'User', user.id, {});
    return { ok: true, emailed: true };
  }

  async resetPasswordWithToken(token: string, newPassword: string): Promise<{ ok: true }> {
    const tokenHash = hashRefreshToken(token);
    const user = await prisma.user.findFirst({
      where: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { gt: new Date() },
      },
    });
    if (!user) {
      throw new BadRequestException({
        code: 'INVALID_RESET_TOKEN',
        message: 'Reset link is invalid or expired. Request a new one.',
      });
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        refreshTokenHash: null,
        failedLogins: 0,
        lockedUntil: null,
      },
    });
    await this.logAudit(user.id, user.email, 'PASSWORD_RESET_COMPLETED', 'User', user.id, {});
    return { ok: true };
  }

  private generateRefreshToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private async storeRefreshToken(userId: string, token: string) {
    const payload = JSON.stringify({ userId, createdAt: Date.now() });
    const tokenHash = hashRefreshToken(token);
    await prisma.user
      .update({ where: { id: userId }, data: { refreshTokenHash: tokenHash } })
      .catch(() => undefined);

    if (this.redis) {
      try {
        await this.redis.setex(`refresh:${token}`, REFRESH_EXPIRY, payload);
        return;
      } catch {
        /* fall back to memory store */
      }
    }
    this.memoryRefresh.set(token, {
      userId,
      expiresAt: Date.now() + REFRESH_EXPIRY * 1000,
    });
  }

  /** Clear refresh sessions + revoke API keys when an org is suspended. */
  async revokeOrganizationAccess(organizationId: string): Promise<{ users: number; apiKeys: number }> {
    const users = await prisma.user.findMany({
      where: { organizationId },
      select: { id: true },
    });
    const userIds = new Set(users.map((u) => u.id));

    const userResult = await prisma.user.updateMany({
      where: { organizationId },
      data: { refreshTokenHash: null },
    });

    const keyResult = await prisma.apiKey.updateMany({
      where: { organizationId, status: 'active' },
      data: { status: 'revoked', revokedAt: new Date() },
    });

    for (const [token, mem] of this.memoryRefresh.entries()) {
      if (userIds.has(mem.userId)) this.memoryRefresh.delete(token);
    }

    return { users: userResult.count, apiKeys: keyResult.count };
  }

  private async recordFailedLogin(email: string, ip: string) {
    try {
      const user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        const failed = user.failedLogins + 1;
        const lockedUntil = failed >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLogins: failed, lockedUntil },
        });
      }
    } catch {
      /* non-critical — don't block login flow on tracking errors */
    }
  }

  private async logAudit(userId: string, email: string, action: string, entityType: string, entityId: string, details: any) {
    try {
      await prisma.auditLog.create({
        data: { userId, userEmail: email, action, entityType, entityId, details: details as any },
      });
    } catch { /* non-critical */ }
  }
}
