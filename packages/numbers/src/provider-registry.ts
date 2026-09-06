import type { NumberProvider } from "./types.js";
import { MockNumberProvider, type MockNumberProviderOptions } from "./mock-provider.js";
import { TwilioNumberProvider, type TwilioNumbersConfig } from "./twilio-provider.js";
import { TelnyxNumberProvider, type TelnyxNumbersConfig } from "./telnyx-provider.js";
import { WholesaleNumberProvider } from "./wholesale-provider.js";
import { OvhNumberProvider, type OvhNumbersConfig } from "./ovh-provider.js";

export type NumberProviderType = "mock" | "twilio" | "telnyx" | "wholesale" | "ovh";

export type NumberProviderFactoryInput = {
  type: NumberProviderType | string;
  mock?: MockNumberProviderOptions;
  twilio?: TwilioNumbersConfig;
  telnyx?: TelnyxNumbersConfig;
  ovh?: OvhNumbersConfig;
};

/** Create a DID provider from integration type + secrets (mirrors telephony registry). */
export function createNumberProvider(input: NumberProviderFactoryInput): NumberProvider {
  const type = String(input.type || "mock").toLowerCase();
  if (type === "twilio" || type === "numbers.twilio") {
    if (!input.twilio) throw new Error("TWILIO_CONFIG_REQUIRED");
    return new TwilioNumberProvider(input.twilio);
  }
  if (type === "telnyx" || type === "numbers.telnyx") {
    if (!input.telnyx) throw new Error("TELNYX_CONFIG_REQUIRED");
    return new TelnyxNumberProvider(input.telnyx);
  }
  if (type === "ovh" || type === "numbers.ovh") {
    if (!input.ovh) throw new Error("OVH_CONFIG_REQUIRED");
    return new OvhNumberProvider(input.ovh);
  }
  if (type === "wholesale" || type === "numbers.wholesale") {
    return new WholesaleNumberProvider();
  }
  return new MockNumberProvider(input.mock ?? {});
}

export const DISCOVERABLE_NUMBER_PROVIDERS: Array<{
  type: NumberProviderType;
  label: string;
  catalogIds: string[];
}> = [
  { type: "telnyx", label: "Telnyx", catalogIds: ["numbers.telnyx"] },
  { type: "twilio", label: "Twilio", catalogIds: ["numbers.twilio"] },
  { type: "ovh", label: "OVH Telecom", catalogIds: ["numbers.ovh"] },
  { type: "wholesale", label: "Wholesale / manual", catalogIds: ["numbers.wholesale"] },
  { type: "mock", label: "Mock (lab)", catalogIds: ["numbers.mock"] },
];
