import { Module } from "@nestjs/common";
import { FeatureFlagsModule } from "../feature-flags/feature-flags.module.js";
import { ApiKeysController } from "./api-keys.controller.js";

@Module({
  imports: [FeatureFlagsModule],
  controllers: [ApiKeysController],
})
export class ApiKeysModule {}
