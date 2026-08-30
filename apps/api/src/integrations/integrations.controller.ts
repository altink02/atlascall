import { Controller, Get, Post, Put, Body, Param, UseGuards, Inject } from '@nestjs/common';
import type { UpsertIntegrationInput } from '@atlascall/integrations';
import { IntegrationsService } from './integrations.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { RequirePermissions } from '../auth/rbac.decorator.js';

@Controller('admin/integrations')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('platform.integrations.manage')
export class IntegrationsController {
  constructor(
    @Inject(IntegrationsService) private readonly integrations: IntegrationsService,
  ) {}

  @Get("catalog")
  catalog() {
    return { integrations: this.integrations.catalog() };
  }

  @Get()
  list() {
    return { items: this.integrations.list() };
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.integrations.get(id);
  }

  @Put(":id")
  upsert(
    @Param("id") id: string,
    @Body() body: Omit<UpsertIntegrationInput, "definitionId">,
  ) {
    return this.integrations.upsert({
      definitionId: id,
      enabled: body.enabled ?? false,
      settings: body.settings ?? {},
      ...(body.secrets ? { secrets: body.secrets } : {}),
    });
  }

  @Post(":id/test")
  test(@Param("id") id: string) {
    return this.integrations.test(id);
  }
}
