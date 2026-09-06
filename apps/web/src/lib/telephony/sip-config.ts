export type SipClientConfig = {
  /** True when live outbound should use the server dialer (not browser SIP UA). */
  configured: boolean;
  /** Never includes password — server dial APIs own credentials. */
  wsUrl?: string;
  domain?: string;
  username?: string;
  callerId?: string;
  uri?: string;
  /** Hint for UI: softphone UA is disabled; use server dialer. */
  dialMode?: "server";
};

export type SipEnv = Record<string, string | undefined>;

/**
 * Softphone bootstrap for the browser.
 * NEVER returns SIP passwords. Live carrier dial uses authenticated server APIs.
 * Real mode reports dialMode=server so the UI does not show a false "SIP not configured" block.
 */
export function buildSipClientConfig(
  authMode: string | undefined,
  _env: SipEnv,
): SipClientConfig {
  if (authMode !== "real") {
    return { configured: false };
  }
  return { configured: true, dialMode: "server" };
}
