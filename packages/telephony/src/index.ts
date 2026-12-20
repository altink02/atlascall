export type { TelephonyProvider } from "./types.js";
export type {
  CallOutcome,
  PlaceCallInput,
  PlaceCallResult,
  TelephonyHealth,
  AgentPresence,
  SimulatedOutcome,
} from "./types.js";
export type {
  SipCallPhase,
  SipProviderConfig,
  SipTransport,
  SipTrunkProvider,
  MakeCallResult,
  SipUaClient,
  SipUaEvent,
} from "./sip-types.js";
export {
  validateE164,
  loadSipProviderConfig,
  normalizeSipCallerId,
  safeSipLogMessage,
} from "./sip-types.js";
export type { MakeCallOptions, InviteOptions } from "./sip-types.js";
export { MockTelephonyProvider } from "./mock-provider.js";
export { UnconfiguredTelephonyProvider } from "./unconfigured-provider.js";
export { TwilioTelephonyProvider, resolveTwilioTwimlUrl, resolveTwilioStatusCallbackUrl } from "./twilio-provider.js";
export {
  computeTwilioSignature,
  safeSignatureEqual,
  verifyTwilioSignature,
} from "./twilio-signature.js";
export type { TwilioSignatureInput } from "./twilio-signature.js";
export { CommPeakProvider } from "./commpeak-provider.js";
export { DidHubApiClient } from "./didhub-api.js";
export type { DidHubApiHealth, DidHubEnvelope } from "./didhub-api.js";
export { FakeSipUaClient } from "./fake-sip-ua.js";
export { UdpSipUaClient } from "./udp-sip-ua.js";
export {
  createTelephonyProvider,
  createSipTrunkFromEnv,
  DISCOVERABLE_PROVIDERS,
} from "./provider-registry.js";
export type { ProviderType, ProviderFactoryInput } from "./provider-registry.js";
export {
  classifyTelephonyFailure,
} from "./diagnostics.js";
export type {
  TelephonyDiagnostic,
  TelephonyErrorCode,
  TelephonyMachineCode,
} from "./diagnostics.js";
