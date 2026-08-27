import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller.js";
import { HealthService } from "./health.service.js";
import { TelephonyModule } from "../telephony/telephony.module.js";

@Module({
  imports: [TelephonyModule],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
