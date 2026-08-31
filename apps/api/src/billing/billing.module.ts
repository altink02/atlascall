import { Module } from "@nestjs/common";
import { BillingController } from "./billing.controller.js";
import { BillingWebhookController } from "./billing.webhook.controller.js";
import { BillingService } from "./billing.service.js";

@Module({
  controllers: [BillingController, BillingWebhookController],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
