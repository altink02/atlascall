import { Module } from "@nestjs/common";
import { IntegrationsModule } from "../integrations/integrations.module.js";
import { TelephonyController } from "./telephony.controller.js";
import { TelephonyService } from "./telephony.service.js";

@Module({
  imports: [IntegrationsModule],
  controllers: [TelephonyController],
  providers: [TelephonyService],
  exports: [TelephonyService],
})
export class TelephonyModule {}
