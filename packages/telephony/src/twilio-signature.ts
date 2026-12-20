import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Twilio request-signature verification.
 *
 * Twilio signs every webhook request with `X-Twilio-Signature`:
 *   base64(HMAC-SHA1(authToken, url + concat(sorted(paramName + paramValue))))
 * where `url` is the exact absolute URL Twilio requested (including the query
 * string as Twilio sent it) and the params are the POST form fields, sorted by
 * name, with duplicate names contributing one value each.
 *
 * Docs: https://www.twilio.com/docs/usage/webhooks/webhooks-security
 */
export type TwilioSignatureInput = {
  /** Value of the `X-Twilio-Signature` header. */
  signature: string | undefined | null;
  /** Absolute URL Twilio requested, exactly as it appeared on the wire. */
  url: string;
  /** POST body parameters (form-urlencoded fields). */
  params: Record<string, unknown> | undefined | null;
  /** Twilio auth token used as the HMAC key. */
  authToken: string;
};

function flattenValues(value: unknown): string[] {
  if (value == null) return [];
  if (Array.isArray(value)) return value.flatMap(flattenValues);
  return [String(value)];
}

/**
 * Compute the expected signature for a request.
 *
 * Body parameters are appended in sorted-name order; for repeated names the
 * values are appended in the order received (matching Twilio's own SDKs).
 */
export function computeTwilioSignature(input: {
  url: string;
  params: Record<string, unknown> | undefined | null;
  authToken: string;
}): string {
  const { url, params, authToken } = input;
  let payload = url;

  if (params) {
    for (const name of Object.keys(params).sort()) {
      for (const value of flattenValues(params[name])) {
        payload += name + value;
      }
    }
  }

  return createHmac("sha1", authToken).update(Buffer.from(payload, "utf8")).digest("base64");
}

/** Constant-time comparison of a provided signature with the expected one. */
export function safeSignatureEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Verify a Twilio webhook signature.
 *
 * `urls` may contain several candidate absolute URLs (proxies such as Render
 * rewrite host headers), and the request is accepted when any candidate
 * matches — Twilio only ever signs the single URL it called.
 */
export function verifyTwilioSignature(
  input: TwilioSignatureInput & { urls?: string[] },
): boolean {
  const provided = input.signature?.trim();
  if (!provided) return false;
  if (!input.authToken) return false;

  const candidates = new Set<string>();
  for (const url of [input.url, ...(input.urls ?? [])]) {
    const trimmed = url?.trim();
    if (trimmed) candidates.add(trimmed);
  }
  if (candidates.size === 0) return false;

  for (const url of candidates) {
    const expected = computeTwilioSignature({
      url,
      params: input.params,
      authToken: input.authToken,
    });
    if (safeSignatureEqual(provided, expected)) return true;
  }
  return false;
}
