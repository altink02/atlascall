import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { TelephonyService } from '../telephony/telephony.service.js';
import type { DialDto } from './dto/calls.dto.js';

const prisma = new PrismaClient();

@Injectable()
export class CallsService {
  constructor(private readonly telephony: TelephonyService) {}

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

    const callId = randomUUID();
    const idempotencyKey = dto.idempotencyKey ?? `dial-${userId}-${dto.leadId}-${Date.now()}`;

    const call = await prisma.call.create({
      data: {
        id: callId,
        leadId: dto.leadId,
        agentId: userId,
        campaignId: dto.campaignId ?? null,
        direction: 'outbound',
        fromNumber: dto.fromNumber ?? null,
        toNumber: dto.toNumber,
        status: 'initiated',
        organizationId: lead.organizationId,
      },
    });

    try {
      const result = await this.telephony.provider.placeCall({
        idempotencyKey,
        callId,
        leadId: dto.leadId,
        campaignId: dto.campaignId ?? '',
        agentId: userId,
        toNumber: dto.toNumber,
        fromNumber: dto.fromNumber ?? '+33000000000',
      });

      const statusMap: Record<string, 'ringing' | 'answered' | 'busy' | 'no_answer' | 'failed' | 'completed'> = {
        ringing: 'ringing',
        answered: 'answered',
        busy: 'busy',
        no_answer: 'no_answer',
        failed: 'failed',
        hangup: 'completed',
        transferred: 'completed',
      };

      const updated = await prisma.call.update({
        where: { id: callId },
        data: {
          status: statusMap[result.status] ?? 'ringing',
          answeredAt: result.status === 'answered' ? new Date() : null,
        },
      });

      return { call: updated, provider: result };
    } catch (err) {
      await prisma.call.update({
        where: { id: callId },
        data: { status: 'failed', endedAt: new Date() },
      });
      const message = err instanceof Error ? err.message : 'Telephony error';
      if (message.includes('TELEPHONY_UNHEALTHY')) {
        throw new ServiceUnavailableException({
          code: 'TELEPHONY_UNHEALTHY',
          message: 'Telephony provider unavailable',
        });
      }
      throw new BadRequestException({ code: 'DIAL_FAILED', message });
    }
  }

  async hangup(userId: string, userOrgId: string | null, userRole: string, callId: string) {
    const call = await prisma.call.findUnique({ where: { id: callId } });
    if (!call) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Call not found' });
    if (userRole !== 'PLATFORM_SUPER_ADMIN' && call.organizationId !== userOrgId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    }

    await prisma.call.update({
      where: { id: callId },
      data: { status: 'completed', endedAt: new Date() },
    });

    return { success: true, callId };
  }
}
