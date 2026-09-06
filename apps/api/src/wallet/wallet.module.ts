import { Module } from "@nestjs/common";
import { WebhooksModule } from "../webhooks/webhooks.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { EmailModule } from "../email/email.module.js";
import { WalletController } from "./wallet.controller.js";
import { WalletService } from "./wallet.service.js";

@Module({
  imports: [WebhooksModule, NotificationsModule, EmailModule],
  controllers: [WalletController],
  providers: [WalletService],
  exports: [WalletService],
})
export class WalletModule {}
