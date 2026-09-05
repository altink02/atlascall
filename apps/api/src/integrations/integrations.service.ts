import { Injectable, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { INTEGRATION_CATALOG } from "@atlascall/integrations";
import { IntegrationStore } from "./integration.store.js";
import type { UpsertIntegrationInput } from "@atlascall/integrations";

const prisma = new PrismaClient();

@Injectable()
export class IntegrationsService implements OnModuleInit {
  private readonly store: IntegrationStore;

  constructor() {
    this.store = new IntegrationStore(
      undefined,
      process.env.DATABASE_URL ? prisma : null,
    );
  }

  getStore(): IntegrationStore {
    return this.store;
  }

  async onModuleInit(): Promise<void> {
    await this.store.hydrateFromDatabase();
    await this.store.ensureMockDisabledWhenProduction();
    await this.store.seedFromEnv();
  }

  catalog() {
    return INTEGRATION_CATALOG;
  }

  list(organizationId?: string) {
    return this.store.listPublic(organizationId);
  }

  listAll() {
    return this.store.listAllPublic();
  }

  get(id: string) {
    return this.store.getPublic(id);
  }

  async upsert(input: UpsertIntegrationInput) {
    return this.store.upsertDurable(input);
  }

  async assignTrunk(organizationId: string, definitionId: string, enabled = true) {
    return this.store.assignToOrganization({ organizationId, definitionId, enabled });
  }

  async test(id: string) {
    return this.store.testDurable(id);
  }
}
