import { Module, forwardRef } from "@nestjs/common";
import { BillingController } from "./billing.controller.js";
import { BillingWebhookController } from "./billing.webhook.controller.js";
import { BillingService } from "./billing.service.js";
import { BillingApprovalService } from "./billing-approval.service.js";
import { EntitlementService } from "./entitlement.service.js";
import { WalletModule } from "../wallet/wallet.module.js";

@Module({
  imports: [forwardRef(() => WalletModule)],
  controllers: [BillingController, BillingWebhookController],
  providers: [BillingService, BillingApprovalService, EntitlementService],
  exports: [BillingService, BillingApprovalService, EntitlementService],
})
export class BillingModule {}
