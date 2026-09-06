import type { DidNumber, NumberProvider, ProvisionResult, SearchNumbersInput } from "./types.js";

export type TelnyxNumbersConfig = {
  apiKey: string;
  /** Optional Voice Connection / Call Control App ID for number association */
  connectionId?: string;
  defaultCountry?: string;
};

/**
 * Live Telnyx Available Phone Numbers + Number Orders API.
 * Requires API key from Integrations → numbers.telnyx.
 */
export class TelnyxNumberProvider implements NumberProvider {
  readonly name = "telnyx";

  constructor(private readonly cfg: TelnyxNumbersConfig) {
    if (!cfg.apiKey?.trim()) {
      throw new Error("TELNYX_CONFIG_REQUIRED");
    }
  }

  private headers(): Record<string, string> {
    return {
      authorization: `Bearer ${this.cfg.apiKey}`,
      "content-type": "application/json",
      accept: "application/json",
    };
  }

  async search(input: SearchNumbersInput): Promise<DidNumber[]> {
    const country = (input.country || this.cfg.defaultCountry || "FR").toUpperCase();
    const limit = Math.min(50, input.limit ?? 20);
    const qs = new URLSearchParams({
      "filter[country_code]": country,
      "filter[limit]": String(limit),
      "filter[features]": "voice",
    });
    if (input.contains) {
      qs.set("filter[phone_number][contains]", input.contains.replace(/\D/g, ""));
    }
    const res = await fetch(`https://api.telnyx.com/v2/available_phone_numbers?${qs}`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`TELNYX_SEARCH_FAILED: HTTP ${res.status} ${text.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      data?: Array<{
        phone_number: string;
        region_information?: Array<{ region_name?: string; region_type?: string }>;
        cost_information?: { monthly_cost?: string; currency?: string };
      }>;
    };
    return (json.data ?? []).map((n) => {
      const e164 = n.phone_number;
      const region =
        n.region_information?.find((r) => r.region_type === "location")?.region_name ??
        n.region_information?.[0]?.region_name;
      const monthly = n.cost_information?.monthly_cost
        ? Math.round(parseFloat(n.cost_information.monthly_cost) * 100)
        : 0;
      return {
        id: `telnyx:${e164}`,
        e164,
        country,
        kind: "geographic" as const,
        ...(region ? { regionLabel: region } : {}),
        status: "available" as const,
        monthlyPriceCents: Number.isFinite(monthly) ? monthly : 0,
        provider: "telnyx",
        providerNumberId: e164,
      };
    });
  }

  async listAssigned(_organizationId: string): Promise<DidNumber[]> {
    return [];
  }

  async purchase(input: {
    providerNumberId: string;
    organizationId: string;
  }): Promise<ProvisionResult> {
    const phone = input.providerNumberId.replace(/^telnyx:/, "");
    const payload: Record<string, unknown> = {
      phone_numbers: [{ phone_number: phone }],
    };
    if (this.cfg.connectionId?.trim()) {
      payload.connection_id = this.cfg.connectionId.trim();
    }
    const res = await fetch("https://api.telnyx.com/v2/number_orders", {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`TELNYX_PURCHASE_FAILED: HTTP ${res.status} ${text.slice(0, 300)}`);
    }
    const json = (await res.json()) as {
      data?: {
        id?: string;
        phone_numbers?: Array<{ phone_number?: string; id?: string; status?: string }>;
        status?: string;
      };
    };
    const ordered = json.data?.phone_numbers?.[0];
    const e164 = ordered?.phone_number ?? phone;
    const did: DidNumber = {
      id: ordered?.id ?? json.data?.id ?? `telnyx:${e164}`,
      e164,
      country: e164.startsWith("+33") ? "FR" : "XX",
      kind: "geographic",
      status: "assigned",
      organizationId: input.organizationId,
      monthlyPriceCents: 0,
      provider: "telnyx",
      providerNumberId: ordered?.id ?? e164,
    };
    return { did };
  }

  async release(providerNumberId: string): Promise<void> {
    // Telnyx: DELETE /v2/phone_numbers/{id} — id may be phone number id or E.164 lookup
    let id = providerNumberId.replace(/^telnyx:/, "");
    if (id.startsWith("+")) {
      const list = await fetch(
        `https://api.telnyx.com/v2/phone_numbers?filter[phone_number]=${encodeURIComponent(id)}`,
        { headers: this.headers(), signal: AbortSignal.timeout(15_000) },
      );
      if (!list.ok) throw new Error(`TELNYX_RELEASE_LOOKUP_FAILED: HTTP ${list.status}`);
      const json = (await list.json()) as { data?: Array<{ id: string }> };
      const found = json.data?.[0]?.id;
      if (!found) return;
      id = found;
    }
    const res = await fetch(`https://api.telnyx.com/v2/phone_numbers/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: this.headers(),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok && res.status !== 404) {
      const text = await res.text().catch(() => "");
      throw new Error(`TELNYX_RELEASE_FAILED: HTTP ${res.status} ${text.slice(0, 200)}`);
    }
  }

  async healthCheck(): Promise<{ ok: boolean; detail: string }> {
    const res = await fetch("https://api.telnyx.com/v2/available_phone_numbers?filter[limit]=1", {
      headers: this.headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return { ok: false, detail: `Telnyx auth failed (HTTP ${res.status})` };
    }
    return { ok: true, detail: "Telnyx numbers API reachable" };
  }
}
