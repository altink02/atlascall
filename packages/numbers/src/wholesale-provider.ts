import type { DidNumber, NumberProvider, ProvisionResult, SearchNumbersInput } from "./types.js";

/**
 * Manual / wholesale DID inventory — no carrier purchase API.
 * Numbers are attached via NumbersService.attach() and stored in Prisma.
 */
export class WholesaleNumberProvider implements NumberProvider {
  readonly name = "wholesale";

  async search(_input: SearchNumbersInput): Promise<DidNumber[]> {
    return [];
  }

  async listAssigned(_organizationId: string): Promise<DidNumber[]> {
    return [];
  }

  async purchase(_input: {
    providerNumberId: string;
    organizationId: string;
  }): Promise<ProvisionResult> {
    throw new Error("USE_ATTACH: wholesale numbers must be attached via POST /numbers/attach");
  }

  async release(_providerNumberId: string): Promise<void> {
    // Inventory is Prisma-owned; release only updates DB status.
  }

  async healthCheck(): Promise<{ ok: boolean; detail: string }> {
    return {
      ok: true,
      detail: "Wholesale / manual attach ready — use Attach number (no carrier catalog)",
    };
  }
}
