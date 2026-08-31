import { Controller, Post, Param, Body, Headers, Inject, UnauthorizedException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { timingSafeEqual } from 'node:crypto';
import { Public } from '../auth/public.decorator.js';
import { RateLimit } from '../common/rate-limit.decorator.js';

const prisma = new PrismaClient();

type WebhookPayload = {
  callId?: string;
  CallSid?: string;
  CallStatus?: string;
  event?: string;
  status?: string;
};

function verifyTelephonySecret(header: string | undefined): boolean {
  const expected = process.env.TELEPHONY_WEBHOOK_SECRET?.trim();
  if (!expected) {
    return process.env.NODE_ENV !== 'production';
  }
  if (!header) return false;
  try {
    const a = Buffer.from(header);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

@Controller('telephony')
export class TelephonyWebhookController {
  @Public()
  @Post('webhooks/:provider')
  @RateLimit({ limit: 120, windowMs: 60_000 })
  async handle(
    @Param('provider') provider: string,
    @Body() body: WebhookPayload,
    @Headers('x-telephony-secret') secretHeader: string | undefined,
  ) {
    if (!verifyTelephonySecret(secretHeader)) {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Invalid telephony webhook secret' });
    }

    const callId = body.callId;
    const statusRaw = (body.CallStatus ?? body.status ?? body.event ?? '').toLowerCase();

    if (!callId) {
      return { ok: true, provider, message: 'Webhook received (no callId)' };
    }

    const statusMap: Record<string, string> = {
      ringing: 'ringing',
      'in-progress': 'answered',
      answered: 'answered',
      completed: 'completed',
      busy: 'busy',
      'no-answer': 'no_answer',
      failed: 'failed',
      hangup: 'completed',
    };

    const mapped = statusMap[statusRaw];
    if (mapped) {
      await prisma.call.updateMany({
        where: { id: callId },
        data: {
          status: mapped as 'ringing' | 'answered' | 'busy' | 'no_answer' | 'failed' | 'completed',
          ...(mapped === 'answered' ? { answeredAt: new Date() } : {}),
          ...(mapped === 'completed' ? { endedAt: new Date() } : {}),
        },
      });
    }

    return { ok: true, provider, callId, status: mapped ?? statusRaw };
  }
}
