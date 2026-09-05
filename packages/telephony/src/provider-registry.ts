import type { SipProviderConfig, SipTrunkProvider } from "./sip-types.js";
import { loadSipProviderConfig } from "./sip-types.js";
import type { TelephonyProvider } from "./types.js";
import { CommPeakProvider } from "./commpeak-provider.js";
import { MockTelephonyProvider } from "./mock-provider.js";
import { TwilioTelephonyProvider } from "./twilio-provider.js";

export type ProviderType = "mock" | "commpeak" | "twilio" | "generic_sip";

export type ProviderFactoryInput = {
  type: ProviderType | string;
  sip?: SipProviderConfig;
  twilio?: { accountSid: string; authToken: string; fromNumber: string };
};

/** Create a telephony provider instance from a type + config (no hardcoded UI coupling). */
export function createTelephonyProvider(input: ProviderFactoryInput): TelephonyProvider {
  const type = String(input.type || "mock").toLowerCase();
  if (type === "commpeak" || type === "generic_sip" || type === "sip.commpeak" || type === "sip.carrier") {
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
    return new TwilioTelephonyProvider(t.accountSid, t.authToken, t.fromNumber);
  }
  return new MockTelephonyProvider();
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
  { type: "commpeak", label: "CommPeak SIP", catalogIds: ["sip.commpeak"] },
  { type: "twilio", label: "Twilio", catalogIds: ["numbers.twilio"] },
  { type: "generic_sip", label: "Generic SIP carrier", catalogIds: ["sip.carrier"] },
  { type: "mock", label: "Mock (lab)", catalogIds: ["numbers.mock"] },
];
