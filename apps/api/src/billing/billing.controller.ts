import { Controller, Get, Post, Body, UseGuards, Inject, Query, BadRequestException } from "@nestjs/common";
import { BillingService } from "./billing.service.js";
import { BillingApprovalService } from "./billing-approval.service.js";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import type { BillingApprovalStatus } from "@prisma/client";

@Controller("billing")
export class BillingController {
  constructor(
    @Inject(BillingService) private readonly billing: BillingService,
    @Inject(BillingApprovalService) private readonly approvals: BillingApprovalService,
  ) {}

  @Get("plans")
  plans() {
    return {
      currency: "EUR",
      stripeConfigured: this.billing.stripeConfigured(),
      telephonyConfigured: this.billing.telephonyConfigured(),
      plans: this.billing.getCatalog(),
    };
  }

  @Get("entitlements/demo")
  demoEntitlements() {
    // Fail-closed in production — demo entitlements are lab-only.
    if (
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_DEMO_ENTITLEMENTS !== "true"
    ) {
      throw new BadRequestException({
        code: "NOT_AVAILABLE",
        message:
          "Demo entitlements are disabled in production. Use GET /billing/status with a real org session.",
      });
    }
    return this.billing.entitlementsFor({
      organizationId: "org_demo",
      planCode: "growth",
      status: "trialing",
      seatsUsed: 0,
      didsUsed: 0,
      minutesUsed: 0,
    });
  }

  @Get("status")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("tenant.billing.view", "platform.billing.manage")
  async status(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.billing.orgStatus(user.orgId),
      error: null,
    };
  }

  @Get("topup-requests")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("tenant.billing.view", "platform.billing.manage")
  async listTopupRequests(
    @CurrentUser() user: { orgId?: string | null },
    @Query("status") status?: BillingApprovalStatus,
  ) {
    if (!user.orgId) {
      throw new BadRequestException({ code: "NO_ORG", message: "Organization required" });
    }
    return {
      success: true,
      data: await this.approvals.listForOrg(user.orgId, status),
      error: null,
    };
  }

  @Post("topup-requests")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("tenant.billing.view", "platform.billing.manage")
  async createTopupRequest(
    @CurrentUser() user: { orgId?: string | null; sub?: string },
    @Body() body: { amountCents: number; note?: string },
  ) {
    if (!user.orgId) {
      throw new BadRequestException({ code: "NO_ORG", message: "Organization required" });
    }
    return {
      success: true,
      data: await this.approvals.requestWalletTopup({
        organizationId: user.orgId,
        amountCents: body.amountCents,
        ...(user.sub ? { requestedById: user.sub } : {}),
        ...(body.note ? { note: body.note } : {}),
      }),
      error: null,
    };
  }

  @Post("checkout")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("tenant.billing.view", "platform.billing.manage")
  async checkout(
    @CurrentUser() user: any,
    @Body() body: { planCode: string; successUrl?: string; cancelUrl?: string },
  ) {
    return {
      success: true,
      data: await this.billing.createCheckoutSession(user.orgId, user.email, body),
      error: null,
    };
  }

  @Post("wallet-topup")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("tenant.billing.view", "platform.billing.manage")
  async walletTopup(
    @CurrentUser() user: { orgId?: string | null; email?: string; sub?: string },
    @Body() body: { amountCents: number; successUrl?: string; cancelUrl?: string },
  ) {
    const payload: {
      amountCents: number;
      successUrl?: string;
      cancelUrl?: string;
      actorUserId?: string;
    } = { amountCents: body.amountCents };
    if (body.successUrl) payload.successUrl = body.successUrl;
    if (body.cancelUrl) payload.cancelUrl = body.cancelUrl;
    if (user.sub) payload.actorUserId = user.sub;
    return {
      success: true,
      data: await this.billing.createWalletTopupCheckout(
        user.orgId ?? null,
        user.email ?? "",
        payload,
      ),
      error: null,
    };
  }
}
