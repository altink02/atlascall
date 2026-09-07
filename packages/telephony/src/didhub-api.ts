/**
 * DidHub REST client (https://api.didhub.io/v1).
 *
 * Outbound PSTN is NOT via REST — DidHub OpenAPI has no /calls place endpoint.
 * Place calls over SIP digest to sip.didhub.io (SIP_USERNAME / SIP_PASSWORD).
 *
 * API keys are currently beta: until DidHub enables request auth for the account,
 * Bearer keys return { code: "unauthenticated", message: "Sign in required" }.
 * Email support@didhub.io to enable, then this client can list numbers/CDRs.
 */

export type DidHubEnvelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; fields?: Record<string, string> } };

export type DidHubApiHealth = {
  status: "healthy" | "degraded" | "unhealthy" | "unknown";
  checkedAt: string;
  details: string;
  code?: string;
};

const DEFAULT_BASE = "https://api.didhub.io/v1";

export class DidHubApiClient {
  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string = DEFAULT_BASE,
  ) {}

  static fromEnv(env: Record<string, string | undefined> = process.env): DidHubApiClient | null {
    const key = (env.DIDHUB_API_KEY ?? "").trim();
    if (!key) return null;
    const base = (env.DIDHUB_API_BASE ?? DEFAULT_BASE).trim() || DEFAULT_BASE;
    return new DidHubApiClient(key, base.replace(/\/$/, ""));
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    };
  }

  async getJson<T>(path: string): Promise<DidHubEnvelope<T>> {
    const res = await fetch(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`, {
      headers: this.headers(),
    });
    const text = await res.text();
    let json: DidHubEnvelope<T> | null = null;
    try {
      json = text ? (JSON.parse(text) as DidHubEnvelope<T>) : null;
    } catch {
      throw new Error(`DIDHUB_BAD_JSON: HTTP ${res.status} ${text.slice(0, 120)}`);
    }
    if (!json) {
      throw new Error(`DIDHUB_EMPTY: HTTP ${res.status}`);
    }
    return json;
  }

  /**
   * Probe whether the API key is accepted for server-to-server calls.
   * Honest about DidHub beta: keys may exist but request middleware still requires session.
   */
  async healthCheck(): Promise<DidHubApiHealth> {
    const checkedAt = new Date().toISOString();
    try {
      const env = await this.getJson<{ balance_cents?: number; currency?: string } | { balance?: unknown }>(
        "/billing/balance",
      );
      if (env.ok) {
        return {
          status: "healthy",
          checkedAt,
          details: "DidHub API key accepted (billing/balance reachable)",
        };
      }
      const code = env.error?.code ?? "unauthenticated";
      const message = env.error?.message ?? "API key rejected";
      if (code === "unauthenticated" || /sign in required/i.test(message)) {
        return {
          status: "degraded",
          checkedAt,
          code: "DIDHUB_API_KEY_NOT_ENABLED",
          details:
            "DidHub API key present but request auth is not enabled for this account (beta). Email support@didhub.io to enable. Outbound still needs SIP trunk digest credentials.",
        };
      }
      return {
        status: "unhealthy",
        checkedAt,
        code,
        details: message,
      };
    } catch (e) {
      return {
        status: "unhealthy",
        checkedAt,
        details: e instanceof Error ? e.message : "DidHub API unreachable",
      };
    }
  }

  async listNumbers(): Promise<DidHubEnvelope<unknown>> {
    return this.getJson("/numbers");
  }

  async listCdrs(query: { limit?: number; direction?: "inbound" | "outbound"; e164?: string } = {}) {
    const params = new URLSearchParams();
    if (query.limit) params.set("limit", String(query.limit));
    if (query.direction) params.set("direction", query.direction);
    if (query.e164) params.set("e164", query.e164);
    const qs = params.toString();
    return this.getJson(`/cdrs${qs ? `?${qs}` : ""}`);
  }
}
