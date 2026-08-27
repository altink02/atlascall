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
};

export type SearchNumbersInput = {
  country: string;
  kind?: NumberKind;
  contains?: string;
  limit?: number;
};

export type ProvisionResult = {
  did: DidNumber;
};

export interface NumberProvider {
  readonly name: string;
  search(input: SearchNumbersInput): Promise<DidNumber[]>;
  purchase(input: {
    providerNumberId: string;
    organizationId: string;
  }): Promise<ProvisionResult>;
  release(providerNumberId: string): Promise<void>;
  healthCheck(): Promise<{ ok: boolean; detail: string }>;
}

/** In-memory FR geographic catalog for demos and CI. */
export class MockNumberProvider implements NumberProvider {
  readonly name = "mock";
  private readonly stock: DidNumber[] = [
    mk("did_paris_1", "+33170000001", "Île-de-France", 500),
    mk("did_paris_2", "+33170000002", "Île-de-France", 500),
    mk("did_lyon_1", "+33478000001", "Auvergne-Rhône-Alpes", 500),
    mk("did_nantes_1", "+33240000001", "Pays de la Loire", 500),
    mk("did_lille_1", "+33320000001", "Hauts-de-France", 500),
  ];

  async search(input: SearchNumbersInput): Promise<DidNumber[]> {
    const limit = input.limit ?? 20;
    return this.stock
      .filter((n) => n.country === input.country && n.status === "available")
      .filter((n) => (input.kind ? n.kind === input.kind : true))
      .filter((n) =>
        input.contains ? n.e164.includes(input.contains.replace(/\s/g, "")) : true,
      )
      .slice(0, limit);
  }

  async purchase(input: {
    providerNumberId: string;
    organizationId: string;
  }): Promise<ProvisionResult> {
    const did = this.stock.find((n) => n.id === input.providerNumberId);
    if (!did || did.status !== "available") {
      throw new Error("NUMBER_UNAVAILABLE");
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
    if (!did) return;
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
 */
export function assertOutboundCliAllowed(did: DidNumber): void {
  if (did.kind === "mobile") {
    throw new Error(
      "MOBILE_CLI_RESTRICTED: French mobile numbers require a compliant mobile access path",
    );
  }
  if (did.status !== "assigned") {
    throw new Error("DID_NOT_ASSIGNED");
  }
}
