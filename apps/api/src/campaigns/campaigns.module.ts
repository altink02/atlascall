import { Module } from '@nestjs/common';
import { CampaignsController } from './campaigns.controller.js';
import { CampaignsService } from './campaigns.service.js';
import { CampaignPreflightService } from './campaign-preflight.service.js';
import { EmergencyStopService } from './emergency-stop.service.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [NotificationsModule],
  controllers: [CampaignsController],
  providers: [CampaignsService, CampaignPreflightService, EmergencyStopService],
  exports: [CampaignsService, CampaignPreflightService, EmergencyStopService],
})
export class CampaignsModule {}
