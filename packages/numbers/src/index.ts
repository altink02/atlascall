/**
 * DID / virtual number inventory.
 * Real provisioning uses Twilio / Telnyx adapters when Integrations secrets are set.
 * Wholesale attach covers manual / SIP DID inventory without a carrier purchase API.
 * Mock provider enables SaaS UX + tests without buying numbers.
 */

export type {
  NumberKind,
  DidStatus,
  DidNumber,
  SearchNumbersInput,
  ProvisionResult,
  NumberProvider,
} from "./types.js";

export {
  DEMO_PAID_NUMBER_ID,
  DEMO_PAID_E164,
  DEMO_ORG_ID,
  MockNumberProvider,
} from "./mock-provider.js";
export type { MockNumberProviderOptions } from "./mock-provider.js";

export { TwilioNumberProvider } from "./twilio-provider.js";
export type { TwilioNumbersConfig } from "./twilio-provider.js";

export { TelnyxNumberProvider } from "./telnyx-provider.js";
export type { TelnyxNumbersConfig } from "./telnyx-provider.js";

export { WholesaleNumberProvider } from "./wholesale-provider.js";

export { OvhNumberProvider } from "./ovh-provider.js";
export type { OvhNumbersConfig } from "./ovh-provider.js";

export { normalizeDidE164, inferDidMeta } from "./e164.js";

export {
  createNumberProvider,
  DISCOVERABLE_NUMBER_PROVIDERS,
} from "./provider-registry.js";
export type {
  NumberProviderType,
  NumberProviderFactoryInput,
} from "./provider-registry.js";

import type { DidNumber } from "./types.js";

/**
 * ARCEP-sensitive: mobile CLI on fixed VoIP outbound is restricted.
 * AtlasCall blocks selecting mobile DIDs as outbound CLI unless explicitly allowed.
 * Demo paid numbers are allowed for UI simulation only (no carrier).
 */
export function assertOutboundCliAllowed(did: DidNumber): void {
  if (did.kind === "mobile") {
    throw new Error(
      "MOBILE_CLI_RESTRICTED: French mobile numbers require a compliant mobile access path",
    );
  }
  if (did.demoPaid) return;
  if (did.status !== "assigned") {
    throw new Error("DID_NOT_ASSIGNED");
  }
}
