import { Controller, Post, Req, Headers, Inject, BadRequestException } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { BillingService } from './billing.service.js';
import { Public } from '../auth/public.decorator.js';
import { RateLimit } from '../common/rate-limit.decorator.js';

@Controller('billing')
export class BillingWebhookController {
  constructor(@Inject(BillingService) private readonly billing: BillingService) {}

  @Public()
  @Post('webhook')
  @RateLimit({ limit: 120, windowMs: 60_000 })
  async stripeWebhook(
    @Req() req: RawBodyRequest<FastifyRequest>,
    @Headers('stripe-signature') signature: string | undefined,
  ) {
    const rawBody = req.rawBody;
    if (!rawBody) {
      throw new BadRequestException({ code: 'NO_BODY', message: 'Raw body required for webhook verification' });
    }
    const result = await this.billing.handleStripeWebhook(rawBody, signature ?? '');
    return { received: true, ...result };
  }
}
