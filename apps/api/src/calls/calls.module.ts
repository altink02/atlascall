import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CallsController } from './calls.controller.js';
import { CallsService } from './calls.service.js';
import { TelephonyModule } from '../telephony/telephony.module.js';
import { ComplianceModule } from '../compliance/compliance.module.js';

@Module({
  imports: [TelephonyModule, AuthModule, ComplianceModule],
  controllers: [CallsController],
  providers: [CallsService],
})
export class CallsModule {}
