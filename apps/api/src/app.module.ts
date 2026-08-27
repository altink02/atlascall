import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module.js";
import { TelephonyModule } from "./telephony/telephony.module.js";
import { BillingModule } from "./billing/billing.module.js";
import { NumbersModule } from "./numbers/numbers.module.js";
import { IntegrationsModule } from "./integrations/integrations.module.js";

@Module({
  imports: [
    HealthModule,
    TelephonyModule,
    BillingModule,
    NumbersModule,
    IntegrationsModule,
  ],
})
export class AppModule {}
