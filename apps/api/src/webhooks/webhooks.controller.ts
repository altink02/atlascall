import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { assertNotImpersonating } from "../common/impersonation.js";
import { FeatureFlagsService } from "../feature-flags/feature-flags.service.js";
import { WebhooksService } from "./webhooks.service.js";

const prisma = new PrismaClient();

const CreateEndpointSchema = z.object({
  url: z.string().url(),
  events: z.array(z.string()).min(1),
  description: z.string().max(200).optional(),
  organizationId: z.string().optional(),
});

export const WEBHOOK_EVENTS = [
  "call.started",
  "call.answered",
  "call.ended",
  "call.failed",
  "user.created",
  "user.suspended",
  "wallet.credited",
  "wallet.debited",
  "low_balance",
  "plan.changed",
] as const;

@Controller("webhooks")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class WebhooksController {
  constructor(
    @Inject(WebhooksService) private readonly webhooks: WebhooksService,
    @Inject(FeatureFlagsService) private readonly flags: FeatureFlagsService,
  ) {}

  @Get("events")
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  events() {
    return { success: true, data: { events: WEBHOOK_EVENTS }, error: null };
  }

  @Get("endpoints")
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async list(@CurrentUser() user: { role: string; orgId?: string | null }) {
    const where =
      user.role === "PLATFORM_SUPER_ADMIN"
        ? {}
        : { organizationId: user.orgId ?? "__none__" };
    const items = await prisma.webhookEndpoint.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        url: true,
        events: true,
        status: true,
        description: true,
        organizationId: true,
        createdAt: true,
      },
    });
    return { success: true, data: { items }, error: null };
  }

  @Post("endpoints")
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async create(
    @CurrentUser() user: { role: string; orgId?: string | null; sub: string; impersonatorId?: string },
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    await this.flags.assertEnabled(
      "webhooks",
      user.role === "PLATFORM_SUPER_ADMIN" ? null : user.orgId ?? null,
    );
    const parsed = CreateEndpointSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({ code: "VALIDATION_ERROR", message: "Invalid webhook endpoint" });
    }
    const orgId =
      user.role === "PLATFORM_SUPER_ADMIN"
        ? parsed.data.organizationId ?? user.orgId ?? null
        : user.orgId ?? null;
    const signingSecret = `whsec_${randomBytes(24).toString("hex")}`;
    const row = await prisma.webhookEndpoint.create({
      data: {
        url: parsed.data.url,
        events: parsed.data.events,
        description: parsed.data.description ?? null,
        organizationId: orgId,
        /** Shared HMAC key (column name historical); never returned after create. */
        secretHash: signingSecret,
        createdById: user.sub,
      },
    });
    return {
      success: true,
      data: {
        id: row.id,
        url: row.url,
        events: row.events,
        /** Shown once for HMAC verification. */
        signingSecret,
      },
      error: null,
    };
  }

  @Delete("endpoints/:id")
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async remove(
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Param("id") id: string,
  ) {
    const row = await prisma.webhookEndpoint.findUnique({ where: { id } });
    if (!row) throw new BadRequestException({ code: "NOT_FOUND", message: "Endpoint not found" });
    if (user.role !== "PLATFORM_SUPER_ADMIN" && row.organizationId !== user.orgId) {
      throw new BadRequestException({ code: "FORBIDDEN", message: "Cross-tenant access denied" });
    }
    await prisma.webhookEndpoint.update({
      where: { id },
      data: { status: "disabled" },
    });
    return { success: true, data: { id, status: "disabled" }, error: null };
  }

  @Get("deliveries")
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async deliveries(@CurrentUser() user: { role: string; orgId?: string | null }) {
    const endpoints = await prisma.webhookEndpoint.findMany({
      where:
        user.role === "PLATFORM_SUPER_ADMIN"
          ? {}
          : { organizationId: user.orgId ?? "__none__" },
      select: { id: true },
    });
    const items = await prisma.webhookDelivery.findMany({
      where: { endpointId: { in: endpoints.map((e) => e.id) } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return { success: true, data: { items }, error: null };
  }

  /** Test fire — platform/tenant can verify endpoint wiring. */
  @Post("endpoints/:id/test")
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async test(
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Param("id") id: string,
  ) {
    const row = await prisma.webhookEndpoint.findUnique({ where: { id } });
    if (!row) throw new BadRequestException({ code: "NOT_FOUND", message: "Endpoint not found" });
    if (user.role !== "PLATFORM_SUPER_ADMIN" && row.organizationId !== user.orgId) {
      throw new BadRequestException({ code: "FORBIDDEN", message: "Cross-tenant access denied" });
    }
    const delivery = await this.webhooks.dispatch({
      organizationId: row.organizationId,
      event: row.events[0] ?? "system",
      payload: { test: true, endpointId: id },
      idempotencyKey: `test:${id}:${Date.now()}`,
    });
    return { success: true, data: delivery, error: null };
  }
}
