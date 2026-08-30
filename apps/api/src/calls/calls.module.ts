import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CallsController } from './calls.controller.js';
import { CallsService } from './calls.service.js';
import { TelephonyModule } from '../telephony/telephony.module.js';

@Module({
  imports: [TelephonyModule, AuthModule],
  controllers: [CallsController],
  providers: [CallsService],
})
export class CallsModule {}
