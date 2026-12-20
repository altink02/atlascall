import { Body, Controller, Get, Patch, UseGuards, Inject, BadRequestException } from "@nestjs/common";
import { z } from "zod";
import { OrganizationsService } from "./organizations.service.js";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { zodErrorMessage } from "../common/zod-validation.js";

const UpdateOrgSettingsSchema = z.object({
  recordingRetentionDays: z.number().int().min(1).max(3650),
});

@Controller("organizations")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class OrganizationsController {
  constructor(@Inject(OrganizationsService) private readonly orgs: OrganizationsService) {}

  @Get("me")
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async me(@CurrentUser() user: { orgId?: string | null; role: string }) {
    return {
      success: true,
      data: await this.orgs.getMine(user.orgId ?? null, user.role),
      error: null,
    };
  }

  @Patch("me")
  @RequirePermissions("tenant.settings.manage", "platform.tenants.manage")
  async updateMe(@CurrentUser() user: { orgId?: string | null; role: string }, @Body() body: unknown) {
    const parsed = UpdateOrgSettingsSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        message: zodErrorMessage(parsed.error),
      });
    }
    return {
      success: true,
      data: await this.orgs.updateMine(user.orgId ?? null, user.role, parsed.data),
      error: null,
    };
  }
}
