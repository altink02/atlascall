import { Injectable, ForbiddenException, NotFoundException, Inject } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import {
  DEMO_ORG_ID,
  DEMO_PAID_NUMBER_ID,
  MockNumberProvider,
  type DidNumber,
  type NumberProvider,
} from "@atlascall/numbers";
import { INTEGRATION_CATALOG } from "@atlascall/integrations";
import { IntegrationsService } from "../integrations/integrations.service.js";

const prisma = new PrismaClient();

/** Demo DID catalog: on in test/dev unless explicitly disabled; off in production unless enabled. */
function allowDemoNumbers(): boolean {
  if (process.env.ALLOW_DEMO_NUMBERS === "true") return true;
  if (process.env.ALLOW_DEMO_NUMBERS === "false") return false;
  return process.env.NODE_ENV !== "production";
}

export type NumberProviderReadiness = {
  id: string;
  name: string;
  enabled: boolean;
  status: string;
  adapterImplemented: boolean;
  secretsConfigured: string[];
  active: boolean;
  detail: string;
};

@Injectable()
export class NumbersService {
  private readonly mock = new MockNumberProvider({
    includeDemoNumbers: allowDemoNumbers(),
  });

  constructor(@Inject(IntegrationsService) private readonly integrations: IntegrationsService) {}

  /** Strip any leftover demoPaid rows from API responses when demos are disabled. */
  private withoutDemo(numbers: DidNumber[]): DidNumber[] {
    if (allowDemoNumbers()) return numbers;
    return numbers.filter((n) => !n.demoPaid && n.id !== DEMO_PAID_NUMBER_ID);
  }
  /** Active provider: mock until real adapters read integration store. */
  resolveProvider(): NumberProvider {
    return this.mock;
  }

  providerReadiness(): NumberProviderReadiness[] {
    const configs = this.integrations.list();
    const numberDefs = INTEGRATION_CATALOG.filter((d) => d.category === "numbers");
    const demosAllowed = allowDemoNumbers();

    return numberDefs.map((def) => {
      const cfg = configs.find((c) => c.definitionId === def.id);
      const enabled = cfg?.enabled ?? false;
      const status = cfg?.status ?? "not_configured";
      const secretsOk = (cfg?.secretsConfigured.length ?? 0) > 0;

      let active = false;
      if (def.id === "numbers.mock") {
        active = demosAllowed && enabled;
      } else {
        active = enabled && secretsOk && def.adapterImplemented;
      }

      let detail = "Not configured";
      if (def.id === "numbers.mock") {
        detail = demosAllowed
          ? enabled
            ? "Demo catalog — no API keys needed"
            : "Demo catalog disabled — enable in Integrations if needed"
          : "Demo numbers off (ALLOW_DEMO_NUMBERS=false)";
      } else if (!def.adapterImplemented) detail = "Save API keys now; live adapter ships next";
      else if (active) detail = "Ready for live provisioning";
      else if (enabled && secretsOk) detail = "Keys saved — awaiting adapter activation";
      else if (enabled) detail = "Enabled — add required API keys";

      return {
        id: def.id,
        name: def.name,
        enabled,
        status,
        adapterImplemented: def.adapterImplemented,
        secretsConfigured: cfg?.secretsConfigured ?? [],
        active,
        detail,
      };
    });
  }

  async catalog(country: string, contains?: string) {
    const provider = this.resolveProvider();
    const health = await provider.healthCheck();
    const numbers = this.withoutDemo(
      await provider.search({
        country,
        kind: "geographic",
        limit: 50,
        includeAssigned: true,
        ...(contains ? { contains } : {}),
      }),
    );
    return { provider: provider.name, health, numbers, readiness: this.providerReadiness() };
  }

  async assigned(organizationId: string) {
    const provider = this.resolveProvider();
    const numbers = this.withoutDemo(await provider.listAssigned(organizationId));
    return { organizationId, numbers, provider: provider.name };
  }

  async purchase(providerNumberId: string, organizationId: string) {
    const provider = this.resolveProvider();
    const result = await provider.purchase({ providerNumberId, organizationId });
    return result;
  }

  async release(providerNumberId: string, userOrgId: string | null, userRole: string) {
    const did = await prisma.didNumber.findFirst({
      where: {
        OR: [{ id: providerNumberId }, { providerNumberId }],
      },
    });
    if (!did) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Number not found' });
    }
    if (userRole !== 'PLATFORM_SUPER_ADMIN') {
      if (!userOrgId || did.organizationId !== userOrgId) {
        throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Cannot release number outside your organization' });
      }
    }

    const provider = this.resolveProvider();
    await provider.release(did.providerNumberId ?? did.id);
    await prisma.didNumber.update({
      where: { id: did.id },
      data: { organizationId: null, status: 'available' },
    });
    return { ok: true, providerNumberId: did.id };
  }

  async health() {
    const provider = this.resolveProvider();
    return provider.healthCheck();
  }

  defaultOrgId(): string {
    return DEMO_ORG_ID;
  }

  formatDid(d: DidNumber) {
    return {
      ...d,
      monthlyPriceEur: (d.monthlyPriceCents / 100).toFixed(2),
    };
  }
}
