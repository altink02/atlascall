export type SipClientConfig = {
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

function present(value: string | undefined): string {
  return (value ?? "").trim();
}

/**
 * Softphone bootstrap for the browser.
 * NEVER returns SIP passwords. Browser softphone is not used for live carrier dial;
 * agents/admins place calls through authenticated server APIs.
 */
export function buildSipClientConfig(
  authMode: string | undefined,
  _env: SipEnv,
): SipClientConfig {
  if (authMode !== "real") {
    return { configured: false };
  }
  // Intentionally do not expose carrier credentials to the browser.
  return { configured: false, dialMode: "server" };
}
