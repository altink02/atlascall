import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClient, type CallStatus, type Prisma } from '@prisma/client';
import { validateE164 } from '@atlascall/telephony';
import { TelephonyService } from '../telephony/telephony.service.js';
import { PreDialGateService } from '../compliance/pre-dial-gate.service.js';
import { assertTenantAccess } from '../common/org-scope.js';
import { ListCallsSchema, type DialDto } from './dto/calls.dto.js';

const prisma = new PrismaClient();

function isSupervisorPlus(role: string): boolean {
  return (
    role === 'SUPERVISOR' ||
    role === 'TENANT_ADMIN' ||
    role === 'PLATFORM_SUPER_ADMIN'
  );
}

@Injectable()
export class CallsService {
  constructor(
    private readonly telephony: TelephonyService,
    private readonly preDial: PreDialGateService,
  ) {}

  private toDto(row: {
    id: string;
    leadId: string | null;
    agentId: string | null;
    campaignId: string | null;
    direction: string;
    fromNumber: string | null;
    toNumber: string | null;
    status: string;
    disposition: string | null;
    durationSec: number;
    recordingUrl: string | null;
    notes: string | null;
    provider: string | null;
    integrationId: string | null;
    providerCallId: string | null;
    requestId: string | null;
    diagnosticJson: unknown;
    startedAt: Date;
    answeredAt: Date | null;
    endedAt: Date | null;
    organizationId: string | null;
    events?: {
      id: string;
      phase: string;
      detail: string | null;
      sipStatus: number | null;
      createdAt: Date;
    }[];
  }) {
    return {
      id: row.id,
      leadId: row.leadId,
      agentId: row.agentId,
      campaignId: row.campaignId,
      direction: row.direction,
      fromNumber: row.fromNumber,
      toNumber: row.toNumber,
      destination: row.toNumber,
      status: row.status,
      disposition: row.disposition,
      durationSec: row.durationSec,
      recordingUrl: row.recordingUrl,
      notes: row.notes,
      provider: row.provider,
      integrationId: row.integrationId,
      providerCallId: row.providerCallId,
      requestId: row.requestId,
      diagnosticJson: row.diagnosticJson ?? null,
      startedAt: row.startedAt.toISOString(),
      answeredAt: row.answeredAt?.toISOString() ?? null,
      endedAt: row.endedAt?.toISOString() ?? null,
      organizationId: row.organizationId,
      events: (row.events ?? []).map((e) => ({
        id: e.id,
        phase: e.phase,
        detail: e.detail,
        sipStatus: e.sipStatus,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  }

  async list(
    userId: string,
    userOrgId: string | null,
    userRole: string,
    filter: unknown,
  ) {
    const dto = ListCallsSchema.parse(filter);

    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const where: Prisma.CallWhereInput = {};

    if (userRole === 'PLATFORM_SUPER_ADMIN') {
      if (dto.orgId) where.organizationId = dto.orgId;
    } else {
      where.organizationId = userOrgId!;
    }

    if (!isSupervisorPlus(userRole)) {
      where.agentId = userId;
    } else if (dto.agentId) {
      where.agentId = dto.agentId;
    }

    if (dto.status) {
      where.status = dto.status as CallStatus;
    }
    if (dto.provider) {
      where.provider = dto.provider;
    }
    if (dto.q) {
      where.toNumber = { contains: dto.q, mode: 'insensitive' };
    }
    if (dto.from || dto.to) {
      where.startedAt = {
        ...(dto.from ? { gte: new Date(dto.from) } : {}),
        ...(dto.to ? { lte: new Date(dto.to) } : {}),
      };
    }

    const skip = (dto.page - 1) * dto.limit;
    const [rows, total] = await Promise.all([
      prisma.call.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        skip,
        take: dto.limit,
      }),
      prisma.call.count({ where }),
    ]);

    return {
      calls: rows.map((r) => this.toDto(r)),
      total,
      page: dto.page,
      limit: dto.limit,
    };
  }

  async get(id: string, userId: string, userOrgId: string | null, userRole: string) {
    const row = await prisma.call.findUnique({
      where: { id },
      include: { events: { orderBy: { createdAt: 'asc' } } },
    });
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Call not found' });
    if (row.organizationId) {
      assertTenantAccess(userRole, userOrgId, row.organizationId);
    } else if (userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    if (!isSupervisorPlus(userRole) && row.agentId !== userId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    return this.toDto(row);
  }

  async dial(userId: string, userOrgId: string | null, userRole: string, dto: DialDto) {
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const lead = await prisma.lead.findUnique({ where: { id: dto.leadId } });
    if (!lead || lead.deletedAt) {
      throw new NotFoundException({ code: 'LEAD_NOT_FOUND', message: 'Lead not found' });
    }
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && lead.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    const destination = validateE164(dto.toNumber);
    const health = await this.telephony.provider.healthCheck();
    const telephonyHealthy = health.status === 'healthy' || health.status === 'degraded';

    const gate = await this.preDial.evaluate({
      path: 'lead_manual',
      organizationId: userOrgId ?? lead.organizationId,
      userRole,
      destination,
      telephonyHealthy,
      agentId: userId,
      leadId: lead.id,
      ...(dto.campaignId ? { campaignId: dto.campaignId } : {}),
    });

    if (!gate.ok) {
      throw new BadRequestException({
        code: gate.code,
        codes: gate.codes,
        message: gate.message,
        reasons: gate.reasons,
      });
    }

    const result = await this.telephony.placeOutbound({
      destination,
      organizationId: lead.organizationId,
      agentId: userId,
      leadId: dto.leadId,
      ...(dto.idempotencyKey ? { idempotencyKey: dto.idempotencyKey } : {}),
      ...(dto.integrationId ? { integrationId: dto.integrationId } : {}),
      ...(dto.callerId
        ? { callerId: validateE164(dto.callerId) }
        : dto.fromNumber
          ? { callerId: dto.fromNumber }
          : {}),
      ...(dto.campaignId ? { campaignId: dto.campaignId } : {}),
    });
    const call = await prisma.call.findUnique({ where: { id: result.callId } });
    return { call, provider: result };
  }

  async hangup(userId: string, userOrgId: string | null, userRole: string, callId: string) {
    const call = await prisma.call.findUnique({ where: { id: callId } });
    if (!call) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Call not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && call.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    if (!isSupervisorPlus(userRole) && call.agentId !== userId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    await this.telephony.hangupTestCall(call.providerCallId ?? call.id);

    return { success: true, callId };
  }
}
