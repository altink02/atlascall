import { Module } from "@nestjs/common";
import { BillingController } from "./billing.controller.js";
import { BillingWebhookController } from "./billing.webhook.controller.js";
import { BillingService } from "./billing.service.js";
import { EntitlementService } from "./entitlement.service.js";
import { WalletModule } from "../wallet/wallet.module.js";

@Module({
  imports: [WalletModule],
  controllers: [BillingController, BillingWebhookController],
  providers: [BillingService, EntitlementService],
  exports: [BillingService, EntitlementService],
})
export class BillingModule {}
