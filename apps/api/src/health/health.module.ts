import { Module } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { HealthController } from "./health.controller.js";
import { HealthService } from "./health.service.js";
import { TelephonyModule } from "../telephony/telephony.module.js";
import { prisma } from "../common/prisma.js";

@Module({
  imports: [TelephonyModule],
  controllers: [HealthController],
  providers: [HealthService, { provide: PrismaClient, useValue: prisma }],
})
export class HealthModule {}
