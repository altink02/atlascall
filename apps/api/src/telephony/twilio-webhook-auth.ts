import { verifyTwilioSignature } from "@atlascall/telephony";

/**
 * Absolute URL candidates for an inbound webhook.
 *
 * Twilio (and most carriers) sign the *absolute* URL they called, but the API
 * runs behind Render/Vercel proxies: `req.headers.host` and `req.protocol` may
 * describe the internal hop instead of the public hostname. We therefore
 * compare the signature against every plausible public base.
 */
export function buildWebhookUrlCandidates(input: {
  /** Raw request target, e.g. `/telephony/webhooks/twilio/status?atlasCallId=abc`. */
  rawUrl: string | undefined;
  /** Origin reconstructed from forwarded headers, e.g. `https://atlascall-api.onrender.com`. */
  requestOrigin?: string | undefined;
  env?: NodeJS.ProcessEnv;
}): string[] {
  const raw = (input.rawUrl ?? "").trim();
  if (!raw) return [];
  const target = raw.startsWith("/") ? raw : `/${raw}`;

  const env = input.env ?? process.env;
  const bases = [
    env.API_PUBLIC_URL,
    env.RENDER_EXTERNAL_URL,
    env.PUBLIC_API_URL,
    env.API_URL,
    input.requestOrigin,
  ]
    .map((value) => (value ?? "").trim().replace(/\/+$/, ""))
    .filter((value) => /^https?:\/\/[^/\s]+/i.test(value));

  const candidates = new Set<string>();
  for (const base of bases) {
    candidates.add(`${base}${target}`);
  }
  return [...candidates];
}

export type TwilioWebhookAuthContext = {
  /** `x-twilio-signature` header. */
  signature: string | undefined;
  /** Raw request target (path + query) as received. */
  rawUrl: string | undefined;
  /** Parsed form body sent by Twilio. */
  params: Record<string, unknown> | undefined;
  /** Origin rebuilt from `x-forwarded-proto` / `host`. */
  requestOrigin?: string | undefined;
  env?: NodeJS.ProcessEnv;
  /** Emits a one-line warning when verification is skipped outside production. */
  onSkip?: (reason: string) => void;
};

/**
 * Verify an inbound Twilio webhook.
 *
 * Fail-closed: production rejects unsigned requests and refuses to trust
 * callbacks when `TWILIO_AUTH_TOKEN` is missing. Outside production the check
 * is skipped (with a warning) so local mock testing keeps working.
 */
export function isTwilioWebhookAuthorized(context: TwilioWebhookAuthContext): boolean {
  const env = context.env ?? process.env;
  const authToken = env.TWILIO_AUTH_TOKEN?.trim() ?? "";
  const isProduction = env.NODE_ENV === "production";

  if (!authToken) {
    if (isProduction) return false;
    context.onSkip?.(
      "TWILIO_AUTH_TOKEN is not set — accepting unsigned Twilio webhook outside production",
    );
    return true;
  }

  const urls = buildWebhookUrlCandidates({
    rawUrl: context.rawUrl,
    requestOrigin: context.requestOrigin,
    env,
  });
  if (urls.length === 0) return false;

  return verifyTwilioSignature({
    signature: context.signature,
    url: urls[0] as string,
    urls,
    params: context.params,
    authToken,
  });
}
