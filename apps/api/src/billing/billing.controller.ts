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
}
