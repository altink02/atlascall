import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { assertNotImpersonating } from "../common/impersonation.js";
import { VouchersService } from "./vouchers.service.js";
import { zodErrorMessage } from "../common/zod-validation.js";

@Controller("vouchers")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class VouchersController {
  constructor(@Inject(VouchersService) private readonly vouchers: VouchersService) {}

  @Get()
  @RequirePermissions("platform.billing.manage")
  async list(@Query("limit") limit?: string) {
    return {
      success: true,
      data: { items: await this.vouchers.list(Number(limit ?? 100)) },
      error: null,
    };
  }

  @Post()
  @RequirePermissions("platform.billing.manage")
  async create(
    @CurrentUser() user: { sub: string; impersonatorId?: string },
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const parsed = z
      .object({
        code: z.string().min(4).max(40),
        creditCents: z.number().int().positive(),
        maxRedemptions: z.number().int().positive().optional(),
        expiresAt: z.string().min(1).nullable().optional(),
        organizationId: z.string().nullable().optional(),
        planCode: z.string().nullable().optional(),
        description: z.string().max(500).nullable().optional(),
      })
      .safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        message: zodErrorMessage(parsed.error),
      });
    }
    return {
      success: true,
      data: await this.vouchers.create({
        code: parsed.data.code,
        creditCents: parsed.data.creditCents,
        createdById: user.sub,
        expiresAt: parsed.data.expiresAt
          ? parsed.data.expiresAt.includes("T")
            ? parsed.data.expiresAt
            : `${parsed.data.expiresAt}T23:59:59.000Z`
          : null,
        ...(parsed.data.maxRedemptions !== undefined
          ? { maxRedemptions: parsed.data.maxRedemptions }
          : {}),
        ...(parsed.data.organizationId !== undefined
          ? { organizationId: parsed.data.organizationId }
          : {}),
        ...(parsed.data.planCode !== undefined ? { planCode: parsed.data.planCode } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
      }),
      error: null,
    };
  }

  @Patch(":id/status")
  @RequirePermissions("platform.billing.manage")
  async setStatus(
    @CurrentUser() user: { impersonatorId?: string },
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const parsed = z.object({ status: z.enum(["active", "disabled"]) }).safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({ code: "VALIDATION_ERROR", message: "status active|disabled required" });
    }
    return {
      success: true,
      data: await this.vouchers.setStatus(id, parsed.data.status),
      error: null,
    };
  }

  @Post("redeem")
  @RequirePermissions("tenant.billing.view", "platform.billing.manage")
  async redeem(
    @CurrentUser() user: { sub: string; role: string; orgId?: string | null; impersonatorId?: string },
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const parsed = z
      .object({
        code: z.string().min(4).max(40),
        organizationId: z.string().optional(),
        idempotencyKey: z.string().min(8).max(120).optional(),
      })
      .safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({ code: "VALIDATION_ERROR", message: "code required" });
    }
    const organizationId =
      user.role === "PLATFORM_SUPER_ADMIN"
        ? parsed.data.organizationId ?? user.orgId ?? null
        : user.orgId ?? null;
    if (!organizationId) {
      throw new BadRequestException({ code: "NO_ORG", message: "Organization required" });
    }
    return {
      success: true,
      data: await this.vouchers.redeem({
        code: parsed.data.code,
        organizationId,
        redeemedById: user.sub,
        idempotencyKey: parsed.data.idempotencyKey ?? randomUUID(),
      }),
      error: null,
    };
  }
}
