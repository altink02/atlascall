import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { prisma } from "../common/prisma.js";
import { zodErrorMessage } from "../common/zod-validation.js";

const RateSchema = z.object({
  prefix: z.string().min(1).max(20),
  country: z.string().max(4).optional().nullable(),
  destinationType: z.enum(["fixed", "mobile", "other"]).default("other"),
  buyMilliCentsPerMinute: z.number().int().min(0).default(0),
  sellMilliCentsPerMinute: z.number().int().min(0),
  connectionFeeMilliCents: z.number().int().min(0).default(0),
  billingIncrementSec: z.number().int().min(1).default(60),
  minChargeMilliCents: z.number().int().min(0).default(0),
  enabled: z.boolean().default(true),
});

function parseRate(body: unknown) {
  const result = RateSchema.safeParse(body ?? {});
  if (!result.success) {
    throw new BadRequestException({
      code: "VALIDATION_ERROR",
      message: zodErrorMessage(result.error),
    });
  }
  return result.data;
}

@Controller("rates")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RatesController {
  @Get()
  @RequirePermissions("platform.billing.manage", "tenant.billing.view")
  async list() {
    const items = await prisma.destinationRate.findMany({
      orderBy: [{ country: "asc" }, { prefix: "asc" }],
    });
    return { success: true, data: { items }, error: null };
  }

  @Post()
  @RequirePermissions("platform.billing.manage")
  async create(@CurrentUser() user: { sub: string }, @Body() body: unknown) {
    const dto = parseRate(body);
    const row = await prisma.destinationRate.create({
      data: {
        prefix: dto.prefix,
        country: dto.country ?? null,
        destinationType: dto.destinationType,
        buyMilliCentsPerMinute: dto.buyMilliCentsPerMinute,
        sellMilliCentsPerMinute: dto.sellMilliCentsPerMinute,
        connectionFeeMilliCents: dto.connectionFeeMilliCents,
        billingIncrementSec: dto.billingIncrementSec,
        minChargeMilliCents: dto.minChargeMilliCents,
        enabled: dto.enabled,
      },
    });
    await prisma.auditLog
      .create({
        data: {
          userId: user.sub,
          userEmail: "platform",
          action: "RATE_CREATED",
          entityType: "DestinationRate",
          entityId: row.id,
          details: dto as object,
        },
      })
      .catch(() => undefined);
    return { success: true, data: row, error: null };
  }

  @Patch(":id")
  @RequirePermissions("platform.billing.manage")
  async update(
    @CurrentUser() user: { sub: string },
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const dto = RateSchema.partial().safeParse(body ?? {});
    if (!dto.success) {
      throw new BadRequestException({ code: "VALIDATION_ERROR", message: "Invalid rate" });
    }
    const data = Object.fromEntries(
      Object.entries(dto.data).filter(([, v]) => v !== undefined),
    );
    const row = await prisma.destinationRate.update({
      where: { id },
      data,
    });
    await prisma.auditLog
      .create({
        data: {
          userId: user.sub,
          userEmail: "platform",
          action: "RATE_UPDATED",
          entityType: "DestinationRate",
          entityId: id,
          details: data as object,
        },
      })
      .catch(() => undefined);
    return { success: true, data: row, error: null };
  }

  @Delete(":id")
  @RequirePermissions("platform.billing.manage")
  async remove(@CurrentUser() user: { sub: string }, @Param("id") id: string) {
    await prisma.destinationRate.delete({ where: { id } });
    await prisma.auditLog
      .create({
        data: {
          userId: user.sub,
          userEmail: "platform",
          action: "RATE_DELETED",
          entityType: "DestinationRate",
          entityId: id,
          details: {},
        },
      })
      .catch(() => undefined);
    return { success: true, data: { id }, error: null };
  }
}
