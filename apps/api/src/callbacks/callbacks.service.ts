import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaClient, Prisma, CallbackStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  CallbackFilterSchema,
  CreateCallbackSchema,
  UpdateCallbackSchema,
} from './dto/callbacks.dto.js';

const prisma = new PrismaClient();

function deriveStatus(
  status: CallbackStatus,
  scheduledAt: Date,
  now = new Date(),
): CallbackStatus {
  if (status === 'scheduled' && scheduledAt <= now) return 'due';
  return status;
}

@Injectable()
export class CallbacksService {
  constructor(private readonly notifications: NotificationsService) {}

  private orgWhere(userRole: string, userOrgId: string | null, userId: string): Prisma.CallbackWhereInput {
    const where: Prisma.CallbackWhereInput = {};
    if (userRole === 'PLATFORM_SUPER_ADMIN') return where;
    if (!userOrgId) throw new ForbiddenException({ code: 'NO_ORG', message: 'Organization required' });
    where.organizationId = userOrgId;
    if (userRole === 'AGENT') where.agentId = userId;
    return where;
  }

  async list(userId: string, userOrgId: string | null, userRole: string, filter: unknown) {
    const dto = CallbackFilterSchema.parse(filter);
    const where = this.orgWhere(userRole, userOrgId, userId);
    const now = new Date();

    if (dto.status && dto.status !== 'all') {
      if (dto.status === 'due') {
        where.OR = [
          { status: 'due' },
          { status: 'scheduled', scheduledAt: { lte: now } },
        ];
      } else if (dto.status === 'scheduled') {
        where.status = 'scheduled';
        where.scheduledAt = { gt: now };
      } else {
        where.status = dto.status as CallbackStatus;
      }
    }
    if (dto.agentId && userRole !== 'AGENT') where.agentId = dto.agentId;

    const skip = (dto.page - 1) * dto.limit;
    const [rows, total] = await Promise.all([
      prisma.callback.findMany({
        where,
        skip,
        take: dto.limit,
        orderBy: { scheduledAt: 'asc' },
        include: {
          lead: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              company: true,
              phone: true,
            },
          },
        },
      }),
      prisma.callback.count({ where }),
    ]);

    const agentIds = [...new Set(rows.map((r) => r.agentId).filter(Boolean))] as string[];
    const agents = agentIds.length
      ? await prisma.user.findMany({ where: { id: { in: agentIds } }, select: { id: true, name: true } })
      : [];
    const agentMap = new Map(agents.map((a) => [a.id, a.name]));

    const callbacks = rows.map((cb) => ({
      id: cb.id,
      leadId: cb.leadId,
      leadName: `${cb.lead.firstName} ${cb.lead.lastName}`.trim(),
      leadCompany: cb.lead.company ?? '',
      phone: cb.lead.phone,
      agentId: cb.agentId,
      agentName: cb.agentId ? agentMap.get(cb.agentId) ?? 'Unassigned' : 'Unassigned',
      scheduledAt: cb.scheduledAt.toISOString(),
      timezone: cb.timezone,
      reason: cb.reason ?? '',
      notes: cb.notes ?? '',
      status: deriveStatus(cb.status, cb.scheduledAt, now),
      campaignId: cb.campaignId,
      callId: cb.callId,
      createdAt: cb.createdAt.toISOString(),
    }));

    return { callbacks, total, page: dto.page, limit: dto.limit };
  }

  async get(id: string, userId: string, userOrgId: string | null, userRole: string) {
    const cb = await prisma.callback.findUnique({
      where: { id },
      include: { lead: true },
    });
    if (!cb) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Callback not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && cb.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }
    if (userRole === 'AGENT' && cb.agentId !== userId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not your callback' });
    }
    return cb;
  }

  async create(userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const data = CreateCallbackSchema.parse(dto);
    if (!userOrgId && userRole !== 'PLATFORM_SUPER_ADMIN') {
      throw new BadRequestException({ code: 'NO_ORG', message: 'Organization required' });
    }

    const lead = await prisma.lead.findUnique({ where: { id: data.leadId } });
    if (!lead || lead.deletedAt) throw new NotFoundException({ code: 'LEAD_NOT_FOUND', message: 'Lead not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && lead.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    const agentId = data.agentId ?? (userRole === 'AGENT' ? userId : null);
    const scheduledAt = new Date(data.scheduledAt);

    const cb = await prisma.callback.create({
      data: {
        organizationId: lead.organizationId,
        leadId: data.leadId,
        agentId,
        createdById: userId,
        scheduledAt,
        timezone: data.timezone,
        reason: data.reason ?? null,
        notes: data.notes ?? null,
        campaignId: data.campaignId ?? null,
        status: scheduledAt <= new Date() ? 'due' : 'scheduled',
      },
    });

    await prisma.lead.update({
      where: { id: data.leadId },
      data: { nextCallbackAt: scheduledAt, status: 'callback' },
    });

    if (agentId) {
      await this.notifications.create({
        userId: agentId,
        organizationId: lead.organizationId,
        type: 'callback_due',
        title: 'Callback scheduled',
        body: `${lead.firstName} ${lead.lastName} — ${scheduledAt.toLocaleString()}`,
        href: '/app/callbacks',
        metadata: { callbackId: cb.id, leadId: lead.id },
      });
    }

    return cb;
  }

  async update(id: string, userId: string, userOrgId: string | null, userRole: string, dto: unknown) {
    const existing = await this.get(id, userId, userOrgId, userRole);
    const data = UpdateCallbackSchema.parse(dto);

    if (data.agentId !== undefined) {
      const agent = await prisma.user.findUnique({ where: { id: data.agentId } });
      if (!agent || agent.organizationId !== existing.organizationId) {
        throw new BadRequestException({ code: 'INVALID_AGENT', message: 'Agent must belong to the same organization' });
      }
    }

    const scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : undefined;

    const cb = await prisma.callback.update({
      where: { id },
      data: {
        ...(scheduledAt !== undefined ? { scheduledAt } : {}),
        ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
        ...(data.reason !== undefined ? { reason: data.reason } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.agentId !== undefined ? { agentId: data.agentId } : {}),
      },
    });

    if (scheduledAt) {
      await prisma.lead.update({
        where: { id: cb.leadId },
        data: { nextCallbackAt: scheduledAt },
      });
    }

    return cb;
  }

  async complete(id: string, userId: string, userOrgId: string | null, userRole: string, callId?: string) {
    await this.get(id, userId, userOrgId, userRole);
    return prisma.callback.update({
      where: { id },
      data: {
        status: 'completed',
        ...(callId ? { callId } : {}),
      },
    });
  }

  async cancel(id: string, userId: string, userOrgId: string | null, userRole: string) {
    await this.get(id, userId, userOrgId, userRole);
    return prisma.callback.update({
      where: { id },
      data: { status: 'cancelled' },
    });
  }

  async markMissed(id: string) {
    return prisma.callback.update({
      where: { id },
      data: { status: 'missed' },
    });
  }

  /** Cron-style: mark overdue scheduled as due + notify agents */
  async processDueCallbacks() {
    const now = new Date();
    const overdue = await prisma.callback.findMany({
      where: {
        status: 'scheduled',
        scheduledAt: { lte: now },
      },
      include: { lead: true },
    });

    for (const cb of overdue) {
      await prisma.callback.update({
        where: { id: cb.id },
        data: { status: 'due' },
      });
      if (cb.agentId) {
        await this.notifications.create({
          userId: cb.agentId,
          organizationId: cb.organizationId,
          type: 'callback_due',
          title: 'Callback due now',
          body: `${cb.lead.firstName} ${cb.lead.lastName}`,
          href: '/app/callbacks',
          metadata: { callbackId: cb.id },
        });
      }
    }

    return { processed: overdue.length };
  }
}
