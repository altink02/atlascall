import type {
  PlaceCallInput,
  PlaceCallResult,
  TelephonyHealth,
  TelephonyProvider,
} from "./types.js";

/**
 * Production fail-closed provider when no real trunk is configured.
 * Never invents ringing/answered outcomes.
 */
export class UnconfiguredTelephonyProvider implements TelephonyProvider {
  readonly name = "unconfigured";

  async connect(): Promise<void> {
    /* no-op */
  }

  async disconnect(): Promise<void> {
    /* no-op */
  }

  async healthCheck(): Promise<TelephonyHealth> {
    return {
      status: "unhealthy",
      checkedAt: new Date().toISOString(),
      details:
        "TELEPHONY_NOT_CONFIGURED: set SIP_PROVIDER=didhub|commpeak (or twilio) with credentials. Mock is disabled in production unless ALLOW_MOCK_TELEPHONY=true.",
    };
  }

  async placeCall(_input: PlaceCallInput): Promise<PlaceCallResult> {
    throw new Error(
      "CONFIGURATION_ERROR: TELEPHONY_NOT_CONFIGURED — outbound dial refused. Configure a real SIP/Twilio provider or enable ALLOW_MOCK_TELEPHONY for lab only.",
    );
  }

  async hangupCall(_providerCallId: string): Promise<void> {
    /* nothing to hang up */
  }

  async getCallStatus(_providerCallId: string): Promise<"failed"> {
    return "failed";
  }
}
