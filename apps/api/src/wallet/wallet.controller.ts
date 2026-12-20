import { Body, Controller, Get, Header, Inject, Param, Post, Query, Res, UseGuards } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { WalletService } from "./wallet.service.js";
import { z } from "zod";
import { BadRequestException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { assertNotImpersonating } from "../common/impersonation.js";
import { zodErrorMessage } from "../common/zod-validation.js";

const MoneySchema = z.object({
  amountCents: z.number().int(),
  reason: z.string().min(3).max(500),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

function parseMoney(body: unknown) {
  const result = MoneySchema.safeParse(body ?? {});
  if (!result.success) {
    throw new BadRequestException({
      code: "VALIDATION_ERROR",
      message: zodErrorMessage(result.error),
    });
  }
  return result.data;
}

@Controller("wallet")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class WalletController {
  constructor(@Inject(WalletService) private readonly wallets: WalletService) {}

  @Get(":organizationId")
  @RequirePermissions("platform.billing.manage", "tenant.billing.view")
  async get(
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Param("organizationId") organizationId: string,
  ) {
    if (
      user.role !== "PLATFORM_SUPER_ADMIN" &&
      user.orgId &&
      user.orgId !== organizationId
    ) {
      throw new BadRequestException({ code: "FORBIDDEN", message: "Cross-tenant wallet access denied" });
    }
    return { success: true, data: await this.wallets.getWallet(organizationId), error: null };
  }

  @Get(":organizationId/transactions")
  @RequirePermissions("platform.billing.manage", "tenant.billing.view")
  async transactions(
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Param("organizationId") organizationId: string,
    @Query("limit") limit?: string,
  ) {
    if (
      user.role !== "PLATFORM_SUPER_ADMIN" &&
      user.orgId &&
      user.orgId !== organizationId
    ) {
      throw new BadRequestException({ code: "FORBIDDEN", message: "Cross-tenant wallet access denied" });
    }
    return {
      success: true,
      data: await this.wallets.listTransactions(organizationId, Number(limit ?? 50)),
      error: null,
    };
  }

  @Get(":organizationId/transactions.csv")
  @RequirePermissions("platform.billing.manage", "tenant.billing.view")
  @Header("content-type", "text/csv; charset=utf-8")
  async transactionsCsv(
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Param("organizationId") organizationId: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    if (
      user.role !== "PLATFORM_SUPER_ADMIN" &&
      user.orgId &&
      user.orgId !== organizationId
    ) {
      throw new BadRequestException({ code: "FORBIDDEN", message: "Cross-tenant wallet access denied" });
    }
    const csv = await this.wallets.exportTransactionsCsv(organizationId);
    reply.header("content-disposition", 'attachment; filename="wallet-transactions.csv"');
    return csv;
  }

  @Post(":organizationId/topup")
  @RequirePermissions("platform.billing.manage")
  async topup(
    @CurrentUser() user: { sub: string; role: string; impersonatorId?: string },
    @Param("organizationId") organizationId: string,
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const dto = parseMoney(body);
    if (dto.amountCents <= 0) {
      throw new BadRequestException({ code: "INVALID_AMOUNT", message: "Top-up must be positive" });
    }
    const data = await this.wallets.topUp(
      user.role,
      user.sub,
      organizationId,
      dto.amountCents,
      dto.reason,
      dto.idempotencyKey ?? `topup:${organizationId}:${randomUUID()}`,
    );
    return { success: true, data, error: null };
  }

  @Post(":organizationId/deduct")
  @RequirePermissions("platform.billing.manage")
  async deduct(
    @CurrentUser() user: { sub: string; role: string; impersonatorId?: string },
    @Param("organizationId") organizationId: string,
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const dto = parseMoney(body);
    if (dto.amountCents <= 0) {
      throw new BadRequestException({ code: "INVALID_AMOUNT", message: "Deduct must be positive" });
    }
    const data = await this.wallets.deduct(
      user.role,
      user.sub,
      organizationId,
      dto.amountCents,
      dto.reason,
      dto.idempotencyKey ?? `deduct:${organizationId}:${randomUUID()}`,
    );
    return { success: true, data, error: null };
  }

  @Post(":organizationId/bonus")
  @RequirePermissions("platform.billing.manage")
  async bonus(
    @CurrentUser() user: { sub: string; role: string; impersonatorId?: string },
    @Param("organizationId") organizationId: string,
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const dto = parseMoney(body);
    const data = await this.wallets.bonus(
      user.role,
      user.sub,
      organizationId,
      Math.abs(dto.amountCents),
      dto.reason,
      dto.idempotencyKey ?? `bonus:${organizationId}:${randomUUID()}`,
    );
    return { success: true, data, error: null };
  }

  @Post(":organizationId/adjust")
  @RequirePermissions("platform.billing.manage")
  async adjust(
    @CurrentUser() user: { sub: string; role: string; impersonatorId?: string },
    @Param("organizationId") organizationId: string,
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const dto = parseMoney(body);
    const data = await this.wallets.adjust(
      user.role,
      user.sub,
      organizationId,
      dto.amountCents,
      dto.reason,
      dto.idempotencyKey ?? `adjust:${organizationId}:${randomUUID()}`,
    );
    return { success: true, data, error: null };
  }
}
