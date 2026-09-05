/**
 * DID / virtual number inventory.
 * Real provisioning requires a carrier account (Telnyx/Twilio/OVH/wholesale).
 * Mock provider enables SaaS UX + tests without buying numbers.
 */

export type NumberKind = "geographic" | "mobile" | "national" | "tollfree";

export type DidStatus =
  | "available"
  | "reserved"
  | "provisioning"
  | "assigned"
  | "released"
  | "error";

export type DidNumber = {
  id: string;
  e164: string;
  country: string;
  kind: NumberKind;
  regionLabel?: string;
  status: DidStatus;
  organizationId?: string;
  monthlyPriceCents: number;
  provider: string;
  providerNumberId?: string;
  /** Included in demo as if customer already paid — not a live carrier DID */
  demoPaid?: boolean;
  label?: string;
};

export type SearchNumbersInput = {
  country: string;
  kind?: NumberKind;
  contains?: string;
  limit?: number;
  /** Include assigned demo numbers in results */
  includeAssigned?: boolean;
};

export type ProvisionResult = {
  did: DidNumber;
};

export interface NumberProvider {
  readonly name: string;
  search(input: SearchNumbersInput): Promise<DidNumber[]>;
  listAssigned(organizationId: string): Promise<DidNumber[]>;
  purchase(input: {
    providerNumberId: string;
    organizationId: string;
  }): Promise<ProvisionResult>;
  release(providerNumberId: string): Promise<void>;
  healthCheck(): Promise<{ ok: boolean; detail: string }>;
}

/** Fixed demo DID — only used when ALLOW_DEMO_NUMBERS=true (never in real app mode). */
export const DEMO_PAID_NUMBER_ID = "did_demo_paid_test";
export const DEMO_PAID_E164 = "+33184990042";
export const DEMO_ORG_ID = "org_demo";

export type MockNumberProviderOptions = {
  /** When false, catalog has no demoPaid DID and no fake FR stock for “live” apps. */
  includeDemoNumbers?: boolean;
};

/** In-memory FR geographic catalog for demos and CI. */
export class MockNumberProvider implements NumberProvider {
  readonly name = "mock";
  private readonly stock: DidNumber[];

  constructor(options: MockNumberProviderOptions = {}) {
    const includeDemo = options.includeDemoNumbers !== false;
    const demo: DidNumber[] = includeDemo
      ? [
          {
            id: DEMO_PAID_NUMBER_ID,
            e164: DEMO_PAID_E164,
            country: "FR",
            kind: "geographic",
            regionLabel: "Île-de-France",
            status: "assigned",
            organizationId: DEMO_ORG_ID,
            monthlyPriceCents: 0,
            provider: "mock",
            providerNumberId: DEMO_PAID_NUMBER_ID,
            demoPaid: true,
            label: "Demo paid test number",
          },
          mk("did_paris_1", "+33170000001", "Île-de-France", 500),
          mk("did_paris_2", "+33170000002", "Île-de-France", 500),
          mk("did_lyon_1", "+33478000001", "Auvergne-Rhône-Alpes", 500),
          mk("did_nantes_1", "+33240000001", "Pays de la Loire", 500),
          mk("did_lille_1", "+33320000001", "Hauts-de-France", 500),
        ]
      : [];
    this.stock = demo;
  }
  async search(input: SearchNumbersInput): Promise<DidNumber[]> {
    const limit = input.limit ?? 20;
    return this.stock
      .filter((n) => n.country === input.country)
      .filter((n) =>
        input.includeAssigned
          ? true
          : n.status === "available" || n.demoPaid === true,
      )
      .filter((n) => (input.kind ? n.kind === input.kind : true))
      .filter((n) =>
        input.contains
          ? n.e164.includes(input.contains.replace(/\s/g, ""))
          : true,
      )
      .slice(0, limit);
  }

  async listAssigned(organizationId: string): Promise<DidNumber[]> {
    return this.stock.filter(
      (n) => n.status === "assigned" && n.organizationId === organizationId,
    );
  }

  async purchase(input: {
    providerNumberId: string;
    organizationId: string;
  }): Promise<ProvisionResult> {
    const did = this.stock.find((n) => n.id === input.providerNumberId);
    if (!did || (did.status !== "available" && !did.demoPaid)) {
      throw new Error("NUMBER_UNAVAILABLE");
    }
    if (did.demoPaid) {
      return { did: { ...did } };
    }
    did.status = "assigned";
    did.organizationId = input.organizationId;
    did.providerNumberId = did.id;
    return { did: { ...did } };
  }

  async release(providerNumberId: string): Promise<void> {
    const did = this.stock.find(
      (n) => n.id === providerNumberId || n.providerNumberId === providerNumberId,
    );
    if (!did || did.demoPaid) return;
    did.status = "available";
    delete did.organizationId;
  }

  async healthCheck(): Promise<{ ok: boolean; detail: string }> {
    return { ok: true, detail: "Mock number inventory ready" };
  }
}

function mk(
  id: string,
  e164: string,
  regionLabel: string,
  monthlyPriceCents: number,
): DidNumber {
  return {
    id,
    e164,
    country: "FR",
    kind: "geographic",
    regionLabel,
    status: "available",
    monthlyPriceCents,
    provider: "mock",
    providerNumberId: id,
  };
}

/**
 * ARCEP-sensitive: mobile CLI on fixed VoIP outbound is restricted.
 * AtlasCall blocks selecting mobile DIDs as outbound CLI unless explicitly allowed.
 * Demo paid numbers are allowed for UI simulation only (no carrier).
 */
export function assertOutboundCliAllowed(did: DidNumber): void {
  if (did.kind === "mobile") {
    throw new Error(
      "MOBILE_CLI_RESTRICTED: French mobile numbers require a compliant mobile access path",
    );
  }
  if (did.demoPaid) return;
  if (did.status !== "assigned") {
    throw new Error("DID_NOT_ASSIGNED");
  }
}
