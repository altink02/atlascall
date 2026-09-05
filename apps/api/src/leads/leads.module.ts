import { Module } from '@nestjs/common';
import { LeadsController } from './leads.controller.js';
import { LeadsService } from './leads.service.js';
import { CsvImportService } from './csv-import.service.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module.js';

@Module({
  imports: [NotificationsModule, FeatureFlagsModule],
  controllers: [LeadsController],
  providers: [LeadsService, CsvImportService],
  exports: [LeadsService],
})
export class LeadsModule {}
