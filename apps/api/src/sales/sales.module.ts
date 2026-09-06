import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { FeatureFlagsModule } from "../feature-flags/feature-flags.module.js";
import { SalesController } from "./sales.controller.js";
import { SalesService } from "./sales.service.js";

@Module({
  imports: [AuthModule, FeatureFlagsModule],
  controllers: [SalesController],
  providers: [SalesService],
  exports: [SalesService],
})
export class SalesModule {}
