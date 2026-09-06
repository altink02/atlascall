import {
  Injectable,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';
import { evaluateOutboundEligibility } from '@atlascall/compliance';
import {
  CreateSuppressionSchema,
  BulkSuppressionSchema,
  CheckEligibilitySchema,
} from './dto/compliance.dto.js';

const prisma = new PrismaClient();

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (phone.startsWith('+')) return '+' + digits;
  if (digits.startsWith('33')) return '+' + digits;
  if (digits.startsWith('0') && digits.length === 10) return '+33' + digits.slice(1);
  return '+' + digits;
}

function withinCallingHours(start: string, end: string, now: Date, tz = 'Europe/Paris'): boolean {
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const current = `${hour}:${minute}`;
    return current >= start && current <= end;
  } catch {
    return true;
  }
}

@Injectable()
export class ComplianceService {
  private orgWhere(userRole: string, userOrgId: string | null): { organizationId: string } | Record<string, never> {
    if (userRole === 'PLATFORM_SUPER_ADMIN') return {};
    if (!userOrgId) throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    return { organizationId: userOrgId };
  }

  async listSuppressions(userOrgId: string | null, userRole: string) {
    const where = this.orgWhere(userRole, userOrgId);
    const rows = await prisma.suppressionEntry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    return rows.map((r) => ({
      id: r.id,
      phone: r.phone,
      reason: r.reason,
      permanent: r.permanent,
      expiresAt: r.expiresAt?.toISOString() ?? null,
      source: r.source,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async addSuppression(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const data = CreateSuppressionSchema.parse(dto);
    if (!userOrgId) throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    const phoneNormalized = normalizePhone(data.phone);

    const entry = await prisma.suppressionEntry.upsert({
      where: {
        organizationId_phoneNormalized: { organizationId: userOrgId, phoneNormalized },
      },
      create: {
        organizationId: userOrgId,
        phone: data.phone,
        phoneNormalized,
        reason: data.reason,
        permanent: data.permanent,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        source: data.source ?? 'manual',
        createdBy: userId,
      },
      update: {
        phone: data.phone,
        reason: data.reason,
        permanent: data.permanent,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        source: data.source ?? 'manual',
      },
    });

    await prisma.lead.updateMany({
      where: { organizationId: userOrgId, phoneNormalized },
      data: { optOut: true, status: 'do_not_call', optOutDate: new Date() },
    });

    return entry;
  }

  async bulkAdd(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const data = BulkSuppressionSchema.parse(dto);
    if (!userOrgId) throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });

    let added = 0;
    for (const phone of data.phones) {
      await this.addSuppression(userId, userOrgId, userRole, {
        phone,
        reason: data.reason,
        permanent: data.permanent,
      });
      added++;
    }
    return { added };
  }

  async removeSuppression(id: string, userOrgId: string | null, userRole: string) {
    const entry = await prisma.suppressionEntry.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Entry not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && entry.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    await prisma.suppressionEntry.delete({ where: { id } });
    return { success: true };
  }

  async isSuppressed(orgId: string, phoneNormalized: string): Promise<boolean> {
    const entry = await prisma.suppressionEntry.findUnique({
      where: { organizationId_phoneNormalized: { organizationId: orgId, phoneNormalized } },
    });
    if (!entry) return false;
    if (entry.permanent) return true;
    if (entry.expiresAt && entry.expiresAt <= new Date()) return false;
    return true;
  }

  async checkEligibility(userOrgId: string | null, userRole: string, dto: unknown, telephonyHealthy: boolean) {
    const data = CheckEligibilitySchema.parse(dto);
    if (!userOrgId) throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });

    const [lead, campaign] = await Promise.all([
      prisma.lead.findUnique({ where: { id: data.leadId } }),
      prisma.campaign.findUnique({
        where: { id: data.campaignId },
        include: { agents: true },
      }),
    ]);

    if (!lead || lead.deletedAt) throw new NotFoundException({ code: 'LEAD_NOT_FOUND', message: 'Lead not found' });
    if (!campaign) throw new NotFoundException({ code: 'CAMPAIGN_NOT_FOUND', message: 'Campaign not found' });
    if (lead.organizationId !== userOrgId || campaign.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    const agentId = data.agentId;
    const agentAuthorized = agentId
      ? campaign.agents.some((a) => a.agentId === agentId)
      : true;

    const suppressed = await this.isSuppressed(userOrgId, lead.phoneNormalized);
    const org = await prisma.organization.findUnique({ where: { id: userOrgId } });
    const tz = org?.timezone ?? 'Europe/Paris';

    const consentMap: Record<string, 'granted' | 'withdrawn' | 'missing' | 'unknown'> = {
      granted: 'granted',
      denied: 'withdrawn',
      unknown: 'unknown',
      expired: 'missing',
    };

    // consentDate = when consent was granted, NOT an expiry. Only pass expiresAt when we have a real end date.
    const consentExpiresAt =
      lead.consentStatus === 'expired'
        ? (lead.consentDate?.toISOString() ?? new Date(0).toISOString())
        : null;

    const result = evaluateOutboundEligibility({
      now: new Date(),
      country: lead.country,
      e164Number: lead.phoneNormalized.startsWith('+') ? lead.phoneNormalized : null,
      campaignEnabled: campaign.state === 'running',
      attemptCount: lead.attemptCount,
      maxAttempts: campaign.maxAttempts,
      suppressed,
      suppressionAvailable: true,
      complianceStoreAvailable: true,
      consentRequired: true,
      consent: {
        status: consentMap[lead.consentStatus] ?? 'unknown',
        expiresAt: consentExpiresAt,
        evidencePresent: lead.consentStatus === 'granted' && Boolean(lead.consentSource),
      },
      agentAuthorized,
      telephonyHealthy,
      telephonyHealthKnown: true,
      withinCallingHours: withinCallingHours(
        campaign.callingHoursStart,
        campaign.callingHoursEnd,
        new Date(),
        tz,
      ),
      callingHoursKnown: true,
      failClosed: true,
    });

    return result;
  }
}
