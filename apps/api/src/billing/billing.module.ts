import { Module } from "@nestjs/common";
import { BillingController } from "./billing.controller.js";
import { BillingWebhookController } from "./billing.webhook.controller.js";
import { BillingService } from "./billing.service.js";
import { EntitlementService } from "./entitlement.service.js";

@Module({
  controllers: [BillingController, BillingWebhookController],
  providers: [BillingService, EntitlementService],
  exports: [BillingService, EntitlementService],
})
export class BillingModule {}
