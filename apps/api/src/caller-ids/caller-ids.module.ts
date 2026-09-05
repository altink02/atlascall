import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CallerIdsController } from './caller-ids.controller.js';
import { CallerIdsService } from './caller-ids.service.js';

@Module({
  imports: [AuthModule],
  controllers: [CallerIdsController],
  providers: [CallerIdsService],
  exports: [CallerIdsService],
})
export class CallerIdsModule {}
