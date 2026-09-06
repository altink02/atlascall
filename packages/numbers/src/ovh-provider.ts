import { createHash } from "node:crypto";
import type { DidNumber, NumberProvider, ProvisionResult, SearchNumbersInput } from "./types.js";

export type OvhNumbersConfig = {
  appKey: string;
  appSecret: string;
  consumerKey: string;
  /** ovh-eu | ovh-ca — maps to API host */
  endpoint?: string;
  /** Required for purchase / claim */
  billingAccount?: string;
  /** Contact used when creating geographic number orders */
  contact?: {
    legalform?: string;
    city?: string;
    zip?: string;
    name?: string;
    firstname?: string;
    email?: string;
    streetName?: string;
    streetNumber?: string;
    phone?: string;
    organisation?: string;
    siret?: string;
    ape?: string;
    socialNomination?: string;
  };
  /** telephony.NumberOffer — default alias */
  offer?: string;
};

const ENDPOINT_HOST: Record<string, string> = {
  "ovh-eu": "https://eu.api.ovh.com/1.0",
  "ovh-ca": "https://ca.api.ovh.com/1.0",
  "ovh-us": "https://api.us.ovhcloud.com/1.0",
};

function toE164(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+") && /^\+[1-9]\d{7,14}$/.test(raw.replace(/[\s()-]/g, ""))) {
    return raw.replace(/[\s()-]/g, "");
  }
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (digits.startsWith("0") && digits.length >= 9) return `+33${digits.slice(1)}`;
  return `+${digits}`;
}

/**
 * Live OVH Telecom numbers adapter.
 * Catalog search uses public endpoints; purchase/claim needs Application Key/Secret + Consumer Key
 * and a telephony billingAccount (Integrations → numbers.ovh).
 */
export class OvhNumberProvider implements NumberProvider {
  readonly name = "ovh";
  private readonly base: string;

  constructor(private readonly cfg: OvhNumbersConfig) {
    if (!cfg.appKey?.trim() || !cfg.appSecret?.trim() || !cfg.consumerKey?.trim()) {
      throw new Error("OVH_CONFIG_REQUIRED");
    }
    const ep = (cfg.endpoint || "ovh-eu").toLowerCase();
    this.base = ENDPOINT_HOST[ep] ?? ENDPOINT_HOST["ovh-eu"]!;
  }

  private async timestamp(): Promise<number> {
    try {
      const res = await fetch(`${this.base}/auth/time`, { signal: AbortSignal.timeout(5_000) });
      if (res.ok) {
        const t = Number(await res.text());
        if (Number.isFinite(t)) return t;
      }
    } catch {
      /* fall through */
    }
    return Math.floor(Date.now() / 1000);
  }

  private sign(method: string, fullUrl: string, body: string, timestamp: number): string {
    // OVHcloud API requires SHA-1 for the request signature (protocol mandate, not password hashing).
    const payload = [
      this.cfg.appSecret,
      this.cfg.consumerKey,
      method.toUpperCase(),
      fullUrl,
      body,
      String(timestamp),
    ].join("+");
    return `$1$${createHash("sha1").update(payload).digest("hex")}`;
  }

  private async request<T>(
    method: string,
    pathAndQuery: string,
    bodyObj?: Record<string, unknown>,
  ): Promise<T> {
    const path = pathAndQuery.startsWith("/") ? pathAndQuery : `/${pathAndQuery}`;
    const fullUrl = `${this.base}${path}`;
    const body = bodyObj ? JSON.stringify(bodyObj) : "";
    const timestamp = await this.timestamp();
    const headers: Record<string, string> = {
      "X-Ovh-Application": this.cfg.appKey,
      "X-Ovh-Consumer": this.cfg.consumerKey,
      "X-Ovh-Timestamp": String(timestamp),
      "X-Ovh-Signature": this.sign(method, fullUrl, body, timestamp),
      accept: "application/json",
    };
    if (body) headers["content-type"] = "application/json";

    const res = await fetch(fullUrl, {
      method,
      headers,
      ...(body ? { body } : {}),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`OVH_API_FAILED: HTTP ${res.status} ${text.slice(0, 300)}`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  /** Public (unauthenticated) OVH catalog helpers */
  private async publicGet<T>(pathAndQuery: string): Promise<T> {
    const path = pathAndQuery.startsWith("/") ? pathAndQuery : `/${pathAndQuery}`;
    const res = await fetch(`${this.base}${path}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`OVH_SEARCH_FAILED: HTTP ${res.status} ${text.slice(0, 200)}`);
    }
    return (await res.json()) as T;
  }

  async search(input: SearchNumbersInput): Promise<DidNumber[]> {
    const country = (input.country || "FR").toLowerCase();
    const limit = Math.min(50, input.limit ?? 20);
    const axiom = input.contains?.replace(/\D/g, "") || input.contains?.trim() || "";

    let zones = await this.publicGet<string[]>(
      `/telephony/number/zones?country=${encodeURIComponent(country)}${
        axiom ? `&axiom=${encodeURIComponent(axiom)}` : ""
      }`,
    );
    if (!Array.isArray(zones) || zones.length === 0) {
      zones = await this.publicGet<string[]>(
        `/telephony/number/zones?country=${encodeURIComponent(country)}`,
      );
    }
    const zoneList = (zones ?? []).slice(0, axiom ? 5 : 3);
    const out: DidNumber[] = [];

    for (const zone of zoneList) {
      if (out.length >= limit) break;
      const nums = await this.publicGet<Array<{ number: string; isPremium?: boolean }>>(
        `/telephony/number/specificNumbers?country=${encodeURIComponent(country)}&type=geographic&zone=${encodeURIComponent(zone)}`,
      );
      for (const n of nums ?? []) {
        if (out.length >= limit) break;
        const e164 = toE164(n.number);
        if (input.contains) {
          const needle = input.contains.replace(/\D/g, "");
          if (needle && !e164.replace(/\D/g, "").includes(needle)) continue;
        }
        out.push({
          id: `ovh:${e164}`,
          e164,
          country: country.toUpperCase(),
          kind: "geographic",
          regionLabel: zone,
          status: "available",
          monthlyPriceCents: n.isPremium ? 0 : 0,
          provider: "ovh",
          // Encode zone for order API
          providerNumberId: `${e164}|${zone}`,
          ...(n.isPremium ? { label: "premium" } : {}),
        });
      }
    }
    return out;
  }

  async listAssigned(_organizationId: string): Promise<DidNumber[]> {
    return [];
  }

  private parseProviderId(providerNumberId: string): { e164: string; zone?: string } {
    const raw = providerNumberId.replace(/^ovh:/, "");
    const [num, zone] = raw.split("|");
    return { e164: toE164(num ?? raw), ...(zone ? { zone } : {}) };
  }

  async purchase(input: {
    providerNumberId: string;
    organizationId: string;
  }): Promise<ProvisionResult> {
    const ba = this.cfg.billingAccount?.trim();
    if (!ba) {
      throw new Error(
        "OVH_BILLING_ACCOUNT_REQUIRED: Set billingAccount on the numbers.ovh integration before purchasing.",
      );
    }

    const { e164, zone } = this.parseProviderId(input.providerNumberId);

    // Claim if already on the OVH billing account (post-payment / pre-owned).
    try {
      const owned = await this.request<string[]>(
        "GET",
        `/telephony/${encodeURIComponent(ba)}/number`,
      );
      const match = (owned ?? []).find((n) => toE164(n) === e164);
      if (match) {
        return {
          did: {
            id: `ovh:${e164}`,
            e164,
            country: e164.startsWith("+33") ? "FR" : "XX",
            kind: "geographic",
            status: "assigned",
            organizationId: input.organizationId,
            monthlyPriceCents: 0,
            provider: "ovh",
            providerNumberId: e164,
            ...(zone ? { regionLabel: zone } : {}),
          },
        };
      }
    } catch {
      /* continue to order */
    }

    if (!zone) {
      throw new Error(
        "OVH_ZONE_REQUIRED: Re-search the catalog and purchase from a listed result (zone is required to order).",
      );
    }

    const c = this.cfg.contact ?? {};
    const order = await this.request<{
      orderId?: number;
      url?: string;
      prices?: { withTax?: { value?: number } };
    }>("POST", `/order/telephony/${encodeURIComponent(ba)}/numberGeographic`, {
      legalform: c.legalform || "individual",
      displayUniversalDirectories: false,
      retractation: true,
      offer: this.cfg.offer || "alias",
      zone,
      city: c.city || "Paris",
      zip: c.zip || "75001",
      specificNumber: e164.replace("+", "00"),
      ...(c.name ? { name: c.name } : {}),
      ...(c.firstname ? { firstname: c.firstname } : {}),
      ...(c.email ? { email: c.email } : {}),
      ...(c.streetName ? { streetName: c.streetName } : {}),
      ...(c.streetNumber ? { streetNumber: c.streetNumber } : {}),
      ...(c.phone ? { phone: c.phone } : {}),
      ...(c.organisation ? { organisation: c.organisation } : {}),
      ...(c.siret ? { siret: c.siret } : {}),
      ...(c.ape ? { ape: c.ape } : {}),
      ...(c.socialNomination ? { socialNomination: c.socialNomination } : {}),
    });

    const orderUrl = order.url || "";
    throw new Error(
      `OVH_ORDER_PAYMENT_REQUIRED: OVH created order #${order.orderId ?? "?"} — complete payment${
        orderUrl ? ` at ${orderUrl}` : ""
      }, then purchase again to claim the number onto your AtlasCall inventory.`,
    );
  }

  async release(providerNumberId: string): Promise<void> {
    // Do not terminate OVH service from AtlasCall release — inventory only.
    void providerNumberId;
  }

  async healthCheck(): Promise<{ ok: boolean; detail: string }> {
    try {
      await this.request<{ nichandle?: string }>("GET", "/me");
      const ba = this.cfg.billingAccount?.trim();
      if (ba) {
        await this.request<string[]>("GET", `/telephony/${encodeURIComponent(ba)}/number`);
        return { ok: true, detail: `OVH API OK (billingAccount ${ba})` };
      }
      return {
        ok: true,
        detail: "OVH API OK — set billingAccount to enable purchase/claim",
      };
    } catch (e) {
      return {
        ok: false,
        detail: e instanceof Error ? e.message.slice(0, 200) : "OVH health check failed",
      };
    }
  }
}
