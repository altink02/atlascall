/**
 * Enrichment modules — ready to plug providers later.
 * The app calls these; you do not scrape manually.
 * Never invent phones, homeowner, or consent.
 */

export type EnrichmentResult<T = unknown> = {
  value: T;
  source: string;
  confidence: number;
  retrievedAt: string;
  reference?: string;
};

export interface EnrichmentProvider {
  name: string;
  healthCheck(): Promise<{ ok: boolean; detail?: string }>;
  normalizePhone?(raw: string): Promise<EnrichmentResult<string | null>>;
  validatePhone?(e164: string): Promise<EnrichmentResult<boolean>>;
  lookupGeography?(postalCode: string): Promise<EnrichmentResult<Record<string, unknown>>>;
  enrichAddress?(address: string): Promise<EnrichmentResult<Record<string, unknown>>>;
  /** Optional licensed phone lookup — implement when you have a contracted provider. */
  lookupPhone?(input: {
    name?: string;
    address?: string;
    postalCode?: string;
  }): Promise<EnrichmentResult<string | null>>;
  enrichProperty?(input: Record<string, unknown>): Promise<EnrichmentResult<Record<string, unknown>>>;
}

export class LocalGeographyProvider implements EnrichmentProvider {
  name = "local_fr_postal_map";

  async healthCheck() {
    return { ok: true, detail: "postal → department / region / zone" };
  }
}

/** Placeholder: wire a licensed provider here later (BYOK). Returns null until configured. */
export class PhoneLookupStub implements EnrichmentProvider {
  name = "phone_lookup_stub";

  async healthCheck() {
    return { ok: true, detail: "not configured — import CSV for phones" };
  }

  async lookupPhone() {
    return {
      value: null,
      source: this.name,
      confidence: 0,
      retrievedAt: new Date().toISOString(),
      reference: "stub",
    };
  }
}

export const enrichmentModules: EnrichmentProvider[] = [
  new LocalGeographyProvider(),
  new PhoneLookupStub(),
];
