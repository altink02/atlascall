import type {
  CallOutcome,
  PlaceCallInput,
  PlaceCallResult,
  SimulatedOutcome,
  TelephonyHealth,
  TelephonyProvider,
} from "./types.js";

type StoredCall = {
  input: PlaceCallInput;
  status: CallOutcome;
  providerCallId: string;
};

/**
 * In-memory telephony for CI, demos, and sandbox without a SIP carrier.
 * Fail-safe: refuses to place a call when forced unhealthy.
 */
export class MockTelephonyProvider implements TelephonyProvider {
  readonly name = "mock";
  private connected = false;
  private healthy = true;
  private readonly calls = new Map<string, StoredCall>();
  private readonly byIdempotency = new Map<string, PlaceCallResult>();
  private nextOutcome: SimulatedOutcome = "answered";

  async connect(): Promise<void> {
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  setHealthy(healthy: boolean): void {
    this.healthy = healthy;
  }

  setNextOutcome(outcome: SimulatedOutcome): void {
    this.nextOutcome = outcome;
  }

  async healthCheck(): Promise<TelephonyHealth> {
    if (!this.connected) {
      return {
        status: "unknown",
        checkedAt: new Date().toISOString(),
        details: "Mock provider not connected",
      };
    }
    return {
      status: this.healthy ? "healthy" : "unhealthy",
      checkedAt: new Date().toISOString(),
      details: this.healthy ? "Mock OK" : "Mock forced unhealthy",
    };
  }

  async placeCall(input: PlaceCallInput): Promise<PlaceCallResult> {
    const existing = this.byIdempotency.get(input.idempotencyKey);
    if (existing) {
      return existing;
    }

    const health = await this.healthCheck();
    if (health.status !== "healthy") {
      throw new Error(
        `TELEPHONY_UNHEALTHY: refusing outbound call (${health.status})`,
      );
    }

    const providerCallId = `mock-${input.callId}`;
    const result: PlaceCallResult = {
      callId: input.callId,
      providerCallId,
      status: this.nextOutcome,
    };
    this.calls.set(providerCallId, {
      input,
      status: this.nextOutcome,
      providerCallId,
    });
    this.byIdempotency.set(input.idempotencyKey, result);
    return result;
  }

  async hangupCall(providerCallId: string): Promise<void> {
    const call = this.calls.get(providerCallId);
    if (call) {
      call.status = "hangup";
    }
  }

  async getCallStatus(providerCallId: string): Promise<CallOutcome> {
    const call = this.calls.get(providerCallId);
    if (!call) {
      throw new Error(`Unknown mock call: ${providerCallId}`);
    }
    return call.status;
  }
}
