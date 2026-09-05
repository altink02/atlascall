import { Module } from "@nestjs/common";
import { IntegrationsModule } from "../integrations/integrations.module.js";
import { BillingModule } from "../billing/billing.module.js";
import { WalletModule } from "../wallet/wallet.module.js";
import { TelephonyController } from "./telephony.controller.js";
import { TelephonyService } from "./telephony.service.js";

@Module({
  imports: [IntegrationsModule, BillingModule, WalletModule],
  controllers: [TelephonyController],
  providers: [TelephonyService],
  exports: [TelephonyService],
})
export class TelephonyModule {}
