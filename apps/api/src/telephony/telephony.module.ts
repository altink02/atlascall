import { Module } from "@nestjs/common";
import { TelephonyService } from "./telephony.service.js";
import { TelephonyWebhookController } from "./telephony.webhook.controller.js";
import { TelephonyController } from "./telephony.controller.js";

@Module({
  controllers: [TelephonyWebhookController, TelephonyController],
  providers: [TelephonyService],
  exports: [TelephonyService],
})
export class TelephonyModule {}
