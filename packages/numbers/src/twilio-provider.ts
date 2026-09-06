import type { DidNumber, NumberProvider, ProvisionResult, SearchNumbersInput } from "./types.js";

export type TwilioNumbersConfig = {
  accountSid: string;
  authToken: string;
};

/**
 * Live Twilio Incoming / Available Phone Numbers API.
 * Requires Account SID + Auth Token from Integrations → numbers.twilio.
 */
export class TwilioNumberProvider implements NumberProvider {
  readonly name = "twilio";

  constructor(private readonly cfg: TwilioNumbersConfig) {
    if (!cfg.accountSid?.trim() || !cfg.authToken?.trim()) {
      throw new Error("TWILIO_CONFIG_REQUIRED");
    }
  }

  private authHeader(): string {
    return `Basic ${Buffer.from(`${this.cfg.accountSid}:${this.cfg.authToken}`).toString("base64")}`;
  }

  private base(): string {
    return `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(this.cfg.accountSid)}`;
  }

  async search(input: SearchNumbersInput): Promise<DidNumber[]> {
    const country = (input.country || "FR").toUpperCase();
    const limit = Math.min(50, input.limit ?? 20);
    const qs = new URLSearchParams({ PageSize: String(limit) });
    if (input.contains) qs.set("Contains", input.contains.replace(/\D/g, ""));
    const url = `${this.base()}/AvailablePhoneNumbers/${country}/Local.json?${qs}`;
    const res = await fetch(url, {
      headers: { authorization: this.authHeader() },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`TWILIO_SEARCH_FAILED: HTTP ${res.status} ${text.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      available_phone_numbers?: Array<{
        phone_number: string;
        friendly_name?: string;
        locality?: string;
        region?: string;
        iso_country?: string;
      }>;
    };
    return (json.available_phone_numbers ?? []).map((n) => {
      const e164 = n.phone_number;
      const region = n.locality || n.region || undefined;
      const label = n.friendly_name || undefined;
      return {
        id: `twilio:${e164}`,
        e164,
        country: n.iso_country ?? country,
        kind: "geographic" as const,
        ...(region ? { regionLabel: region } : {}),
        status: "available" as const,
        monthlyPriceCents: 0,
        provider: "twilio",
        providerNumberId: e164,
        ...(label ? { label } : {}),
      };
    });
  }

  async listAssigned(_organizationId: string): Promise<DidNumber[]> {
    // Assigned inventory is owned by Prisma after purchase; Twilio Incoming list is org-wide.
    return [];
  }

  async purchase(input: {
    providerNumberId: string;
    organizationId: string;
  }): Promise<ProvisionResult> {
    const phone = input.providerNumberId.replace(/^twilio:/, "");
    const body = new URLSearchParams({ PhoneNumber: phone });
    const res = await fetch(`${this.base()}/IncomingPhoneNumbers.json`, {
      method: "POST",
      headers: {
        authorization: this.authHeader(),
        "content-type": "application/x-www-form-urlencoded",
      },
      body,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`TWILIO_PURCHASE_FAILED: HTTP ${res.status} ${text.slice(0, 300)}`);
    }
    const json = (await res.json()) as {
      sid?: string;
      phone_number?: string;
      friendly_name?: string;
    };
    const e164 = json.phone_number ?? phone;
    const label = json.friendly_name || undefined;
    const did: DidNumber = {
      id: json.sid ?? `twilio:${e164}`,
      e164,
      country: e164.startsWith("+33") ? "FR" : "XX",
      kind: "geographic",
      status: "assigned",
      organizationId: input.organizationId,
      monthlyPriceCents: 0,
      provider: "twilio",
      providerNumberId: json.sid ?? e164,
      ...(label ? { label } : {}),
    };
    return { did };
  }

  async release(providerNumberId: string): Promise<void> {
    const sid = providerNumberId.replace(/^twilio:/, "");
    if (!sid.startsWith("PN")) {
      // Look up by phone number
      const list = await fetch(
        `${this.base()}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(sid)}`,
        { headers: { authorization: this.authHeader() }, signal: AbortSignal.timeout(15_000) },
      );
      if (!list.ok) throw new Error(`TWILIO_RELEASE_LOOKUP_FAILED: HTTP ${list.status}`);
      const json = (await list.json()) as { incoming_phone_numbers?: Array<{ sid: string }> };
      const found = json.incoming_phone_numbers?.[0]?.sid;
      if (!found) return;
      await this.release(found);
      return;
    }
    const res = await fetch(`${this.base()}/IncomingPhoneNumbers/${encodeURIComponent(sid)}.json`, {
      method: "DELETE",
      headers: { authorization: this.authHeader() },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok && res.status !== 404) {
      const text = await res.text().catch(() => "");
      throw new Error(`TWILIO_RELEASE_FAILED: HTTP ${res.status} ${text.slice(0, 200)}`);
    }
  }

  async healthCheck(): Promise<{ ok: boolean; detail: string }> {
    const res = await fetch(`${this.base()}.json`, {
      headers: { authorization: this.authHeader() },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return { ok: false, detail: `Twilio auth failed (HTTP ${res.status})` };
    }
    return { ok: true, detail: "Twilio numbers API reachable" };
  }
}
