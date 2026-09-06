import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  Inject,
  Optional,
} from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import {
  DEMO_ORG_ID,
  DEMO_PAID_NUMBER_ID,
  MockNumberProvider,
  createNumberProvider,
  normalizeDidE164,
  inferDidMeta,
  type DidNumber,
  type NumberKind,
  type NumberProvider,
} from "@atlascall/numbers";
import { INTEGRATION_CATALOG } from "@atlascall/integrations";
import { IntegrationsService } from "../integrations/integrations.service.js";
import { EntitlementService } from "../billing/entitlement.service.js";

const prisma = new PrismaClient();

const LIVE_NUMBER_DEFS = ["numbers.telnyx", "numbers.twilio", "numbers.ovh"] as const;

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

type ResolvedProvider = {
  provider: NumberProvider;
  definitionId: string;
  storeId: string | null;
};

@Injectable()
export class NumbersService {
  private readonly mock = new MockNumberProvider({
    includeDemoNumbers: allowDemoNumbers(),
  });

  constructor(
    @Inject(IntegrationsService) private readonly integrations: IntegrationsService,
    @Optional() @Inject(EntitlementService) private readonly entitlements?: EntitlementService,
  ) {}

  /** Strip any leftover demoPaid rows from API responses when demos are disabled. */
  private withoutDemo(numbers: DidNumber[]): DidNumber[] {
    if (allowDemoNumbers()) return numbers;
    return numbers.filter((n) => !n.demoPaid && n.id !== DEMO_PAID_NUMBER_ID);
  }

  private toDid(row: {
    id: string;
    e164: string;
    country: string;
    kind: string;
    regionLabel: string | null;
    status: string;
    organizationId: string | null;
    monthlyPriceCents: number;
    provider: string;
    providerNumberId: string | null;
  }): DidNumber {
    return {
      id: row.id,
      e164: row.e164,
      country: row.country,
      kind: row.kind as DidNumber["kind"],
      ...(row.regionLabel ? { regionLabel: row.regionLabel } : {}),
      status: row.status as DidNumber["status"],
      ...(row.organizationId ? { organizationId: row.organizationId } : {}),
      monthlyPriceCents: row.monthlyPriceCents,
      provider: row.provider,
      ...(row.providerNumberId ? { providerNumberId: row.providerNumberId } : {}),
    };
  }

  /**
   * Prefer enabled live numbers.* integration with secrets (platform global),
   * else mock when demos are allowed.
   */
  resolveProvider(organizationId?: string): ResolvedProvider {
    const store = this.integrations.getStore();
    const candidates = this.integrations.listAll().filter((c) =>
      LIVE_NUMBER_DEFS.includes(c.definitionId as (typeof LIVE_NUMBER_DEFS)[number]),
    );

    // Prefer org-scoped, then platform-global (organizationId "")
    const ordered = [
      ...candidates.filter((c) => organizationId && c.organizationId === organizationId),
      ...candidates.filter((c) => !c.organizationId),
      ...candidates,
    ];

    const seen = new Set<string>();
    for (const cfg of ordered) {
      if (seen.has(cfg.id)) continue;
      seen.add(cfg.id);
      if (!cfg.enabled) continue;
      const def = INTEGRATION_CATALOG.find((d) => d.id === cfg.definitionId);
      if (!def?.adapterImplemented) continue;

      try {
        if (cfg.definitionId === "numbers.twilio") {
          const accountSid =
            String(cfg.settings.accountSid ?? "").trim() ||
            store.revealSecret(cfg.id, "accountSid") ||
            "";
          const authToken = store.revealSecret(cfg.id, "authToken") ?? "";
          if (!accountSid || !authToken) continue;
          return {
            provider: createNumberProvider({
              type: "twilio",
              twilio: { accountSid, authToken },
            }),
            definitionId: cfg.definitionId,
            storeId: cfg.id,
          };
        }
        if (cfg.definitionId === "numbers.telnyx") {
          const apiKey = store.revealSecret(cfg.id, "apiKey") ?? "";
          if (!apiKey) continue;
          const connectionId = String(cfg.settings.connectionId ?? "").trim() || undefined;
          const defaultCountry = String(cfg.settings.defaultCountry ?? "FR").trim() || "FR";
          return {
            provider: createNumberProvider({
              type: "telnyx",
              telnyx: {
                apiKey,
                ...(connectionId ? { connectionId } : {}),
                defaultCountry,
              },
            }),
            definitionId: cfg.definitionId,
            storeId: cfg.id,
          };
        }
        if (cfg.definitionId === "numbers.ovh") {
          const appKey = store.revealSecret(cfg.id, "appKey") ?? "";
          const appSecret = store.revealSecret(cfg.id, "appSecret") ?? "";
          const consumerKey = store.revealSecret(cfg.id, "consumerKey") ?? "";
          if (!appKey || !appSecret || !consumerKey) continue;
          const billingAccount = String(cfg.settings.billingAccount ?? "").trim() || undefined;
          const endpoint = String(cfg.settings.endpoint ?? "ovh-eu").trim() || "ovh-eu";
          const legalform = String(cfg.settings.legalform ?? "individual").trim() || "individual";
          return {
            provider: createNumberProvider({
              type: "ovh",
              ovh: {
                appKey,
                appSecret,
                consumerKey,
                endpoint,
                ...(billingAccount ? { billingAccount } : {}),
                contact: {
                  legalform,
                  city: String(cfg.settings.contactCity ?? "Paris").trim() || "Paris",
                  zip: String(cfg.settings.contactZip ?? "75001").trim() || "75001",
                  ...(cfg.settings.contactEmail
                    ? { email: String(cfg.settings.contactEmail).trim() }
                    : {}),
                },
              },
            }),
            definitionId: cfg.definitionId,
            storeId: cfg.id,
          };
        }
      } catch {
        continue;
      }
    }

    if (allowDemoNumbers()) {
      const mockCfg = this.integrations.list().find((c) => c.definitionId === "numbers.mock");
      if (!mockCfg || mockCfg.enabled !== false) {
        return {
          provider: this.mock,
          definitionId: "numbers.mock",
          storeId: mockCfg?.id ?? "numbers.mock",
        };
      }
    }

    throw new BadRequestException({
      code: "NO_NUMBER_PROVIDER",
      message:
        "No DID provider configured. Enable Telnyx, Twilio, or OVH under Integrations and add API credentials, or set ALLOW_DEMO_NUMBERS=true for the mock catalog.",
    });
  }

  providerReadiness(organizationId?: string): NumberProviderReadiness[] {
    const configs = organizationId
      ? this.integrations.list(organizationId)
      : this.integrations.list();
    const numberDefs = INTEGRATION_CATALOG.filter((d) => d.category === "numbers");
    const demosAllowed = allowDemoNumbers();

    let resolvedId: string | null = null;
    try {
      resolvedId = this.resolveProvider(organizationId).definitionId;
    } catch {
      resolvedId = null;
    }

    return numberDefs.map((def) => {
      const cfg = configs.find((c) => c.definitionId === def.id);
      const enabled = cfg?.enabled ?? false;
      const status = cfg?.status ?? "not_configured";
      const secretsOk = (cfg?.secretsConfigured.length ?? 0) > 0 ||
        (def.id === "numbers.twilio" && Boolean(cfg?.settings?.accountSid));

      let active = false;
      if (def.id === "numbers.mock") {
        active = demosAllowed && resolvedId === "numbers.mock";
      } else {
        active = resolvedId === def.id;
      }

      let detail = "Not configured";
      if (def.id === "numbers.mock") {
        detail = demosAllowed
          ? enabled !== false
            ? "Demo catalog — no API keys needed"
            : "Demo catalog disabled — enable in Integrations if needed"
          : "Demo numbers off (ALLOW_DEMO_NUMBERS=false)";
      } else if (def.id === "numbers.wholesale") {
        detail = "Manual attach ready — POST /numbers/attach (no carrier catalog)";
        active = true;
      } else if (!def.adapterImplemented) detail = "Save API keys now; live adapter ships next";
      else if (active) detail = "Active — live search & purchase";
      else if (enabled && secretsOk) detail = "Keys saved — enable to use for provisioning";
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

  async catalog(country: string, contains?: string, organizationId?: string) {
    let provider: NumberProvider;
    try {
      ({ provider } = this.resolveProvider(organizationId));
    } catch (e) {
      const detail =
        e instanceof BadRequestException
          ? String((e.getResponse() as { message?: string })?.message ?? e.message)
          : e instanceof Error
            ? e.message
            : "No number provider";
      return {
        provider: "none",
        health: { ok: false, detail },
        numbers: [] as DidNumber[],
        readiness: this.providerReadiness(organizationId),
      };
    }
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
    return {
      provider: provider.name,
      health,
      numbers,
      readiness: this.providerReadiness(organizationId),
    };
  }

  async assigned(organizationId: string) {
    let providerName = "prisma";
    let fromProvider: DidNumber[] = [];
    try {
      const resolved = this.resolveProvider(organizationId);
      providerName = resolved.provider.name;
      if (resolved.provider.name === "mock") {
        fromProvider = this.withoutDemo(await resolved.provider.listAssigned(organizationId));
      }
    } catch {
      /* Assigned inventory is Prisma-owned even without a catalog provider */
    }

    let fromDb: DidNumber[] = [];
    try {
      const rows = await prisma.didNumber.findMany({
        where: { organizationId, status: "assigned" },
        orderBy: { createdAt: "desc" },
      });
      fromDb = rows.map((r) => this.toDid(r));
    } catch {
      fromDb = [];
    }

    const seen = new Set(fromDb.map((n) => n.e164));
    const merged = [...fromDb, ...fromProvider.filter((n) => !seen.has(n.e164))];
    return { organizationId, numbers: merged, provider: providerName };
  }

  async purchase(providerNumberId: string, organizationId: string) {
    if (this.entitlements) {
      await this.entitlements.assertCanAssignDid(organizationId);
    }

    const { provider } = this.resolveProvider(organizationId);
    let result: { did: DidNumber };
    try {
      result = await provider.purchase({ providerNumberId, organizationId });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("NUMBER_UNAVAILABLE")) {
        throw new BadRequestException({
          code: "NUMBER_UNAVAILABLE",
          message: "That number is no longer available.",
        });
      }
      if (msg.includes("OVH_ORDER_PAYMENT_REQUIRED")) {
        throw new BadRequestException({
          code: "OVH_ORDER_PAYMENT_REQUIRED",
          message: msg.replace(/^OVH_ORDER_PAYMENT_REQUIRED:\s*/, "").slice(0, 500),
        });
      }
      if (msg.includes("CONFIG_REQUIRED") || msg.includes("NO_NUMBER_PROVIDER") || msg.includes("BILLING_ACCOUNT_REQUIRED")) {
        throw new BadRequestException({
          code: "NO_NUMBER_PROVIDER",
          message: "DID provider credentials are missing or invalid.",
        });
      }
      throw new BadRequestException({
        code: "PURCHASE_FAILED",
        message: msg.slice(0, 400),
      });
    }

    const did = result.did;
    const row = await prisma.didNumber
      .upsert({
        where: { e164: did.e164 },
        create: {
          e164: did.e164,
          country: did.country || "FR",
          kind: did.kind,
          ...(did.regionLabel ? { regionLabel: did.regionLabel } : {}),
          status: "assigned",
          monthlyPriceCents: did.monthlyPriceCents ?? 0,
          provider: did.provider,
          providerNumberId: did.providerNumberId ?? did.id,
          organizationId,
        },
        update: {
          status: "assigned",
          organizationId,
          provider: did.provider,
          providerNumberId: did.providerNumberId ?? did.id,
          monthlyPriceCents: did.monthlyPriceCents ?? 0,
          ...(did.regionLabel ? { regionLabel: did.regionLabel } : {}),
        },
      })
      .catch((e: unknown) => {
        // Mock/unit tests may lack Organization FK rows; live providers must persist.
        if (provider.name === "mock") return null;
        throw e;
      });

    if (!row) return result;
    return {
      did: {
        ...this.toDid(row),
        ...(did.demoPaid ? { demoPaid: true as const } : {}),
      },
    };
  }

  /**
   * Manually attach a wholesale / SIP DID already owned outside AtlasCall purchase APIs.
   * Enforces DID quota and refuses numbers already assigned to another org.
   */
  async attach(input: {
    e164: string;
    organizationId: string;
    kind?: NumberKind;
    country?: string;
    label?: string;
    regionLabel?: string;
    monthlyPriceCents?: number;
    actorUserId?: string;
    actorEmail?: string;
  }) {
    let e164: string;
    try {
      e164 = normalizeDidE164(input.e164);
    } catch (e) {
      throw new BadRequestException({
        code: "INVALID_E164",
        message: e instanceof Error ? e.message.replace(/^INVALID_E164:\s*/, "") : "Invalid number",
      });
    }

    const inferred = inferDidMeta(e164);
    const kind = input.kind ?? inferred.kind;
    const country = (input.country || inferred.country || "FR").toUpperCase();
    const monthlyPriceCents = Math.max(0, Math.floor(input.monthlyPriceCents ?? 0));

    const existing = await prisma.didNumber.findUnique({ where: { e164 } });
    if (
      existing &&
      existing.status === "assigned" &&
      existing.organizationId &&
      existing.organizationId !== input.organizationId
    ) {
      throw new BadRequestException({
        code: "DID_IN_USE",
        message: "That number is already assigned to another organization.",
      });
    }

    const alreadyMine =
      existing?.organizationId === input.organizationId && existing.status === "assigned";
    if (this.entitlements && !alreadyMine) {
      await this.entitlements.assertCanAssignDid(input.organizationId);
    }

    const row = await prisma.didNumber.upsert({
      where: { e164 },
      create: {
        e164,
        country,
        kind,
        ...(input.regionLabel ? { regionLabel: input.regionLabel } : {}),
        status: "assigned",
        monthlyPriceCents,
        provider: "wholesale",
        providerNumberId: e164,
        organizationId: input.organizationId,
      },
      update: {
        status: "assigned",
        organizationId: input.organizationId,
        provider: "wholesale",
        providerNumberId: e164,
        kind,
        country,
        monthlyPriceCents,
        ...(input.regionLabel ? { regionLabel: input.regionLabel } : {}),
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          userId: input.actorUserId ?? "system",
          userEmail: input.actorEmail ?? "system",
          organizationId: input.organizationId,
          action: "DID_ATTACHED",
          entityType: "DidNumber",
          entityId: row.id,
          details: {
            e164,
            provider: "wholesale",
            kind,
            ...(input.label ? { label: input.label } : {}),
          },
        },
      });
    } catch {
      /* ignore */
    }

    return {
      did: {
        ...this.toDid(row),
        ...(input.label ? { label: input.label } : {}),
      },
    };
  }

  async release(providerNumberId: string, userOrgId: string | null, userRole: string) {
    const did = await prisma.didNumber.findFirst({
      where: {
        OR: [{ id: providerNumberId }, { providerNumberId }, { e164: providerNumberId }],
      },
    });
    if (!did) {
      // Allow releasing mock-only inventory that was never persisted
      if (allowDemoNumbers()) {
        try {
          await this.mock.release(providerNumberId);
          return { ok: true, providerNumberId };
        } catch {
          /* fall through */
        }
      }
      throw new NotFoundException({ code: "NOT_FOUND", message: "Number not found" });
    }
    if (userRole !== "PLATFORM_SUPER_ADMIN") {
      if (!userOrgId || did.organizationId !== userOrgId) {
        throw new ForbiddenException({
          code: "FORBIDDEN",
          message: "Cannot release number outside your organization",
        });
      }
    }

    try {
      if (did.provider === "wholesale") {
        await createNumberProvider({ type: "wholesale" }).release(did.providerNumberId ?? did.e164);
      } else if (did.provider === "mock") {
        await this.mock.release(did.providerNumberId ?? did.id);
      } else {
        const { provider } = this.resolveProvider(did.organizationId ?? undefined);
        await provider.release(did.providerNumberId ?? did.e164);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new BadRequestException({
        code: "RELEASE_FAILED",
        message: msg.slice(0, 400),
      });
    }
    await prisma.didNumber.update({
      where: { id: did.id },
      data: { organizationId: null, status: "available" },
    });
    return { ok: true, providerNumberId: did.id };
  }

  async health(organizationId?: string) {
    const { provider } = this.resolveProvider(organizationId);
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
