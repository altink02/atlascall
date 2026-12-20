import { Body, Controller, Get, Inject, Patch, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { BadRequestException } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { Public } from "../auth/public.decorator.js";
import { PlatformSettingsService } from "./platform-settings.service.js";
import { zodErrorMessage } from "../common/zod-validation.js";

const PatchSchema = z.object({
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().min(3).max(500).optional(),
});

@Controller()
export class PlatformSettingsController {
  constructor(
    @Inject(PlatformSettingsService) private readonly settings: PlatformSettingsService,
  ) {}

  /** Public status for login banner — no secrets. */
  @Public()
  @Get("auth/status")
  async authStatus() {
    const data = await this.settings.get();
    return {
      success: true,
      data: {
        maintenanceMode: data.maintenanceMode,
        maintenanceMessage: data.maintenanceMode ? data.maintenanceMessage : null,
      },
      error: null,
    };
  }

  @Get("platform/settings")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("platform.tenants.manage")
  async get() {
    return { success: true, data: await this.settings.get(), error: null };
  }

  @Patch("platform/settings")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("platform.tenants.manage")
  async patch(
    @CurrentUser() user: { sub: string },
    @Body() body: unknown,
  ) {
    const parsed = PatchSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        message: zodErrorMessage(parsed.error),
      });
    }
    const patch: Partial<{ maintenanceMode: boolean; maintenanceMessage: string }> = {};
    if (parsed.data.maintenanceMode !== undefined) patch.maintenanceMode = parsed.data.maintenanceMode;
    if (parsed.data.maintenanceMessage !== undefined) {
      patch.maintenanceMessage = parsed.data.maintenanceMessage;
    }
    const data = await this.settings.update(patch, user.sub);
    return { success: true, data, error: null };
  }
}
