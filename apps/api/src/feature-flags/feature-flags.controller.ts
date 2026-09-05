import { Body, Controller, Get, Inject, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { assertNotImpersonating } from "../common/impersonation.js";
import { FeatureFlagsService } from "./feature-flags.service.js";
import { z } from "zod";
import { BadRequestException } from "@nestjs/common";

@Controller("feature-flags")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class FeatureFlagsController {
  constructor(@Inject(FeatureFlagsService) private readonly flags: FeatureFlagsService) {}

  @Get()
  @RequirePermissions("platform.tenants.manage", "tenant.settings.manage")
  async list(@CurrentUser() user: { role: string; orgId?: string | null }) {
    if (user.role === "PLATFORM_SUPER_ADMIN") {
      return { success: true, data: { items: await this.flags.list() }, error: null };
    }
    const items = await this.flags.list();
    const effective = await Promise.all(
      items.map(async (f) => ({
        key: f.key,
        description: f.description,
        enabled: await this.flags.isEnabled(f.key, user.orgId),
      })),
    );
    return { success: true, data: { items: effective }, error: null };
  }

  @Patch(":key")
  @RequirePermissions("platform.tenants.manage")
  async setGlobal(
    @CurrentUser() user: { impersonatorId?: string },
    @Param("key") key: string,
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const parsed = z.object({ enabled: z.boolean() }).safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({ code: "VALIDATION_ERROR", message: "enabled boolean required" });
    }
    return {
      success: true,
      data: await this.flags.setGlobal(key, parsed.data.enabled),
      error: null,
    };
  }

  @Post(":key/org-override")
  @RequirePermissions("platform.tenants.manage")
  async orgOverride(
    @CurrentUser() user: { impersonatorId?: string },
    @Param("key") key: string,
    @Body() body: unknown,
  ) {
    assertNotImpersonating(user);
    const parsed = z
      .object({
        organizationId: z.string().min(1),
        enabled: z.boolean().nullable(),
      })
      .safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        message: "organizationId and enabled (bool|null) required",
      });
    }
    return {
      success: true,
      data: await this.flags.setOrgOverride(
        key,
        parsed.data.organizationId,
        parsed.data.enabled,
      ),
      error: null,
    };
  }
}
