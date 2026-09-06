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
