import { Body, Controller, Get, Inject, Param, Post, Put } from "@nestjs/common";
import type { UpsertIntegrationInput } from "@atlascall/integrations";
import { IntegrationsService } from "./integrations.service.js";

/**
 * Admin integrations API.
 * Auth/RBAC gate arrives in Phase 4 — until then treat as technician-only network.
 */
@Controller("admin/integrations")
export class IntegrationsController {
  constructor(
    @Inject(IntegrationsService)
    private readonly integrations: IntegrationsService,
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
