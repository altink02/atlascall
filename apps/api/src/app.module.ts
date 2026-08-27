import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module.js";
import { TelephonyModule } from "./telephony/telephony.module.js";

@Module({
  imports: [HealthModule, TelephonyModule],
})
export class AppModule {}
