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
import { z } from "zod";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { assertNotImpersonating } from "../common/impersonation.js";
import { InvoicesService } from "./invoices.service.js";
import { zodErrorMessage } from "../common/zod-validation.js";

@Controller("invoices")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class InvoicesController {
  constructor(@Inject(InvoicesService) private readonly invoices: InvoicesService) {}

  @Get()
  @RequirePermissions("platform.billing.manage", "tenant.billing.view")
  async list(
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Query("organizationId") organizationId?: string,
    @Query("limit") limit?: string,
  ) {
    const orgFilter =
      user.role === "PLATFORM_SUPER_ADMIN"
        ? organizationId ?? null
        : user.orgId ?? "__none__";
    return {
      success: true,
      data: {
        items: await this.invoices.listForOrg(
          orgFilter === null ? null : orgFilter,
          Number(limit ?? 50),
        ),
      },
      error: null,
    };
  }

  @Get(":id")
  @RequirePermissions("platform.billing.manage", "tenant.billing.view")
  async get(
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Param("id") id: string,
  ) {
    const orgScope = user.role === "PLATFORM_SUPER_ADMIN" ? null : user.orgId ?? "__none__";
    return {
      success: true,
      data: await this.invoices.get(id, orgScope),
      error: null,
    };
  }

  @Post("generate")
  @RequirePermissions("platform.billing.manage")
  async generate(
    @CurrentUser() user: { sub: string; impersonatorId?: string },
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const parsed = z
      .object({
        organizationId: z.string().min(1),
        periodStart: z.string().min(1),
        periodEnd: z.string().min(1),
        includePlanFee: z.boolean().optional(),
        notes: z.string().max(1000).nullable().optional(),
        issue: z.boolean().optional(),
      })
      .safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        message: zodErrorMessage(parsed.error),
      });
    }
    const toIso = (s: string, endOfDay = false) => {
      if (s.includes("T")) return new Date(s).toISOString();
      return new Date(`${s}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`).toISOString();
    };
    return {
      success: true,
      data: await this.invoices.generate({
        organizationId: parsed.data.organizationId,
        periodStart: toIso(parsed.data.periodStart, false),
        periodEnd: toIso(parsed.data.periodEnd, true),
        createdById: user.sub,
        ...(parsed.data.includePlanFee !== undefined
          ? { includePlanFee: parsed.data.includePlanFee }
          : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        ...(parsed.data.issue !== undefined ? { issue: parsed.data.issue } : {}),
      }),
      error: null,
    };
  }

  @Patch(":id/paid")
  @RequirePermissions("platform.billing.manage")
  async markPaid(
    @CurrentUser() user: { impersonatorId?: string },
    @Param("id") id: string,
  ) {
    assertNotImpersonating(user);
    return { success: true, data: await this.invoices.markPaid(id), error: null };
  }

  @Patch(":id/void")
  @RequirePermissions("platform.billing.manage")
  async voidInvoice(
    @CurrentUser() user: { impersonatorId?: string },
    @Param("id") id: string,
  ) {
    assertNotImpersonating(user);
    return { success: true, data: await this.invoices.void(id), error: null };
  }
}
