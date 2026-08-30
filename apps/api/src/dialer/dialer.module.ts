import { Module } from '@nestjs/common';
import { DialerController } from './dialer.controller.js';
import { DialerService } from './dialer.service.js';
import { TelephonyModule } from '../telephony/telephony.module.js';
import { ComplianceModule } from '../compliance/compliance.module.js';
import { CallbacksModule } from '../callbacks/callbacks.module.js';
import { BillingModule } from '../billing/billing.module.js';

@Module({
  imports: [TelephonyModule, ComplianceModule, CallbacksModule, BillingModule],
  controllers: [DialerController],
  providers: [DialerService],
  exports: [DialerService],
})
export class DialerModule {}
