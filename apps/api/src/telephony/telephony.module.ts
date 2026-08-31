import { Module } from "@nestjs/common";
import { TelephonyService } from "./telephony.service.js";
import { TelephonyWebhookController } from "./telephony.webhook.controller.js";

@Module({
  controllers: [TelephonyWebhookController],
  providers: [TelephonyService],
  exports: [TelephonyService],
})
export class TelephonyModule {}
