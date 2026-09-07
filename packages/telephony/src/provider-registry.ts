import type { SipProviderConfig, SipTrunkProvider } from "./sip-types.js";
import { loadSipProviderConfig } from "./sip-types.js";
import type { TelephonyProvider } from "./types.js";
import { CommPeakProvider } from "./commpeak-provider.js";
import { MockTelephonyProvider } from "./mock-provider.js";
import { TwilioTelephonyProvider } from "./twilio-provider.js";
import { UnconfiguredTelephonyProvider } from "./unconfigured-provider.js";

export type ProviderType =
  | "mock"
  | "commpeak"
  | "didhub"
  | "twilio"
  | "generic_sip"
  | "unconfigured";

export type ProviderFactoryInput = {
  type: ProviderType | string;
  sip?: SipProviderConfig;
  twilio?: { accountSid: string; authToken: string; fromNumber: string; twimlUrl?: string };
  /** When false (default in production), unknown/missing types do not become mock. */
  allowMock?: boolean;
};

function mockAllowed(explicit?: boolean): boolean {
  if (explicit === true) return true;
  if (explicit === false) return false;
  // Never default to mock — even in development — without explicit opt-in.
  return process.env.ALLOW_MOCK_TELEPHONY === "true";
}

/** Create a telephony provider instance from a type + config (no hardcoded UI coupling). */
export function createTelephonyProvider(input: ProviderFactoryInput): TelephonyProvider {
  const type = String(input.type || "").trim().toLowerCase();
  if (!type || type === "unconfigured") {
    return new UnconfiguredTelephonyProvider();
  }
  if (
    type === "commpeak" ||
    type === "didhub" ||
    type === "generic_sip" ||
    type === "sip.commpeak" ||
    type === "sip.didhub" ||
    type === "sip.carrier"
  ) {
    if (!input.sip) {
      throw new Error("SIP_CONFIG_REQUIRED: SIP credentials missing for provider");
    }
    return new CommPeakProvider(input.sip);
  }
  if (type === "twilio" || type === "numbers.twilio") {
    const t = input.twilio;
    if (!t?.accountSid || !t.authToken) {
      throw new Error("TWILIO_CONFIG_REQUIRED");
    }
    if (!t.twimlUrl?.trim() && !process.env.TWILIO_TWIML_URL?.trim()) {
      throw new Error(
        "TWILIO_TWIML_URL_REQUIRED: refusing Twilio demo TwiML default in live dial path",
      );
    }
    return new TwilioTelephonyProvider(
      t.accountSid,
      t.authToken,
      t.fromNumber,
      t.twimlUrl ?? process.env.TWILIO_TWIML_URL,
    );
  }
  if (type === "mock" || type === "numbers.mock") {
    if (!mockAllowed(input.allowMock)) {
      return new UnconfiguredTelephonyProvider();
    }
    return new MockTelephonyProvider();
  }
  throw new Error(
    `UNKNOWN_TELEPHONY_PROVIDER: ${type} — refuse silent mock fallback`,
  );
}

export function createSipTrunkFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): SipTrunkProvider | null {
  const cfg = loadSipProviderConfig(env);
  if (!cfg) return null;
  return new CommPeakProvider(cfg);
}

export const DISCOVERABLE_PROVIDERS: Array<{
  type: ProviderType;
  label: string;
  catalogIds: string[];
}> = [
  { type: "didhub", label: "DidHub SIP", catalogIds: ["sip.didhub"] },
  { type: "commpeak", label: "CommPeak SIP", catalogIds: ["sip.commpeak"] },
  { type: "twilio", label: "Twilio", catalogIds: ["numbers.twilio"] },
  { type: "generic_sip", label: "Generic SIP carrier", catalogIds: ["sip.carrier"] },
  { type: "mock", label: "Mock (lab)", catalogIds: ["numbers.mock"] },
];
