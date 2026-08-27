import { Injectable } from "@nestjs/common";
import { INTEGRATION_CATALOG } from "@atlascall/integrations";
import { IntegrationStore } from "./integration.store.js";
import type { UpsertIntegrationInput } from "@atlascall/integrations";

@Injectable()
export class IntegrationsService {
  private readonly store = new IntegrationStore();

  catalog() {
    return INTEGRATION_CATALOG;
  }

  list() {
    return this.store.listPublic();
  }

  get(id: string) {
    return this.store.getPublic(id);
  }

  upsert(input: UpsertIntegrationInput) {
    return this.store.upsert(input);
  }

  test(id: string) {
    return this.store.test(id);
  }
}
