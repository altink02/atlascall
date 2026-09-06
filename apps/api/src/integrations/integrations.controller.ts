import { BadRequestException, Body, Controller, Get, Inject, Param, Post, Put, UseGuards } from '@nestjs/common';
import type { UpsertIntegrationInput } from '@atlascall/integrations';
import { IntegrationsService } from './integrations.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';

@Controller('admin/integrations')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class IntegrationsController {
  constructor(
    @Inject(IntegrationsService) private readonly integrations: IntegrationsService,
  ) {}

  @Get("catalog")
  @RequirePermissions('platform.integrations.manage', 'tenant.telephony.manage')
  catalog() {
    return { integrations: this.integrations.catalog() };
  }

  @Get()
  @RequirePermissions('platform.integrations.manage', 'tenant.telephony.manage')
  list(@CurrentUser() user: { role: string; orgId?: string | null }) {
    if (user.role === 'PLATFORM_SUPER_ADMIN') {
      return { items: this.integrations.listAll() };
    }
    return { items: this.integrations.list(user.orgId ?? undefined) };
  }

  @Get(":id")
  @RequirePermissions('platform.integrations.manage', 'tenant.telephony.manage')
  get(@Param("id") id: string) {
    return this.integrations.get(id);
  }

  /** Platform global admin only — returns plaintext SIP/password secrets. */
  @Get(":id/secrets")
  @RequirePermissions('platform.integrations.manage')
  revealSecrets(@Param("id") id: string) {
    return this.integrations.revealSecrets(id);
  }

  @Put(":id")
  @RequirePermissions('platform.integrations.manage', 'tenant.telephony.manage')
  upsert(
    @Param("id") id: string,
    @Body() body: Omit<UpsertIntegrationInput, "definitionId">,
    @CurrentUser() user: { role: string; orgId?: string | null },
  ) {
    const organizationId =
      user.role === 'PLATFORM_SUPER_ADMIN'
        ? (body.organizationId ?? "")
        : (user.orgId ?? "");
    if (user.role !== 'PLATFORM_SUPER_ADMIN' && body.organizationId && body.organizationId !== user.orgId) {
      throw new BadRequestException({
        code: 'FORBIDDEN',
        message: 'Cannot write integrations for another organization.',
      });
    }
    return this.integrations.upsert({
      definitionId: id.includes("__") ? id.split("__").slice(1).join("__") : id,
      enabled: body.enabled ?? false,
      settings: body.settings ?? {},
      ...(body.secrets ? { secrets: body.secrets } : {}),
      organizationId,
    });
  }

  /** Platform: clone global SIP/trunk config onto a tenant. */
  @Post(":id/assign")
  @RequirePermissions('platform.integrations.manage')
  async assign(
    @Param("id") id: string,
    @Body() body: { organizationId?: string; enabled?: boolean },
  ) {
    const organizationId = body.organizationId?.trim();
    if (!organizationId) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'organizationId is required',
      });
    }
    const definitionId = id.includes("__") ? id.split("__").slice(1).join("__") : id;
    const item = await this.integrations.assignTrunk(
      organizationId,
      definitionId,
      body.enabled ?? true,
    );
    return { success: true, data: item, error: null };
  }

  @Post(":id/test")
  @RequirePermissions('platform.integrations.manage', 'tenant.telephony.manage')
  test(@Param("id") id: string) {
    return this.integrations.test(id);
  }
}
