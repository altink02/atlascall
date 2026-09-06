import { Controller, Get, Post, Body, UseGuards, Inject } from "@nestjs/common";
import { BillingService } from "./billing.service.js";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";

@Controller("billing")
export class BillingController {
  constructor(
    @Inject(BillingService) private readonly billing: BillingService,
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
