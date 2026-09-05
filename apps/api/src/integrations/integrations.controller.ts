import { Controller, Get, Post, Put, Body, Param, UseGuards, Inject } from '@nestjs/common';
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
    const orgId =
      user.role === 'PLATFORM_SUPER_ADMIN' ? undefined : user.orgId ?? undefined;
    return { items: this.integrations.list(orgId) };
  }

  @Get(":id")
  @RequirePermissions('platform.integrations.manage', 'tenant.telephony.manage')
  get(@Param("id") id: string) {
    return this.integrations.get(id);
  }

  @Put(":id")
  @RequirePermissions('platform.integrations.manage', 'tenant.telephony.manage')
  upsert(
    @Param("id") id: string,
    @Body() body: Omit<UpsertIntegrationInput, "definitionId">,
    @CurrentUser() user: { role: string; orgId?: string | null },
  ) {
    const organizationId =
      body.organizationId ??
      (user.role === 'PLATFORM_SUPER_ADMIN' ? "" : user.orgId ?? "");
    return this.integrations.upsert({
      definitionId: id.includes("__") ? id.split("__").slice(1).join("__") : id,
      enabled: body.enabled ?? false,
      settings: body.settings ?? {},
      ...(body.secrets ? { secrets: body.secrets } : {}),
      organizationId,
    });
  }

  @Post(":id/test")
  @RequirePermissions('platform.integrations.manage', 'tenant.telephony.manage')
  test(@Param("id") id: string) {
    return this.integrations.test(id);
  }
}
