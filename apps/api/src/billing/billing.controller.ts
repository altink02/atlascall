import { Controller, Get, Inject } from "@nestjs/common";
import { BillingService } from "./billing.service.js";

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
}
