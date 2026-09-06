import { Module, forwardRef } from '@nestjs/common';
import { ComplianceController } from './compliance.controller.js';
import { ComplianceService } from './compliance.service.js';
import { PreDialGateService } from './pre-dial-gate.service.js';
import { TelephonyModule } from '../telephony/telephony.module.js';

@Module({
  imports: [forwardRef(() => TelephonyModule)],
  controllers: [ComplianceController],
  providers: [ComplianceService, PreDialGateService],
  exports: [ComplianceService, PreDialGateService],
})
export class ComplianceModule {}
