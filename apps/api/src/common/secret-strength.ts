/**
 * Guards against predictable secrets leaking from templates into production.
 *
 * `SESSION_SECRET` doubles as the JWT signing key (auth/jwt-config.ts) and as
 * the AES pepper protecting stored carrier credentials
 * (integrations/secret-crypto.ts). Shipping a committed placeholder therefore
 * means forgeable tokens and decryptable provider secrets, so production refuses
 * to start with a value that ever appeared in the repository.
 */

/** Values that have appeared in this repository's docs/templates. Never valid. */
export const KNOWN_PLACEHOLDER_SECRETS: readonly string[] = [
  "dev-secret-change-in-production",
  "atlascall-prod-secret-key-32chars",
  "dev-only-pepper-change-me-32chars!!",
  "changeme",
  "change-me",
  "change-me-in-production",
  "replace-me",
  "your-secret-here",
  "<generate>",
  "<secret>",
];

export const MIN_SECRET_LENGTH = 32;

export type SecretProblem = "empty" | "too_short" | "known_placeholder" | "low_entropy";

/** Returns the reason a secret is unacceptable, or null when it is usable. */
export function findSecretProblem(
  value: string | undefined | null,
  options: { minLength?: number } = {},
): SecretProblem | null {
  const secret = (value ?? "").trim();
  if (!secret) return "empty";
  const normalized = secret.toLowerCase();
  if (KNOWN_PLACEHOLDER_SECRETS.some((placeholder) => normalized.includes(placeholder.toLowerCase()))) {
    return "known_placeholder";
  }

  const minLength = options.minLength ?? MIN_SECRET_LENGTH;
  if (secret.length < minLength) return "too_short";

  // "aaaaaaaa…" / "1234567890123456…" style values carry no real entropy.
  const unique = new Set(secret).size;
  if (unique <= Math.max(2, Math.floor(secret.length / 8))) return "low_entropy";

  return null;
}

/** Error message for a rejected secret, or null when the secret is acceptable. */
export function secretProblemMessage(name: string, value: string | undefined | null): string | null {
  const problem = findSecretProblem(value);
  if (!problem) return null;
  switch (problem) {
    case "empty":
      return `${name} must be set to a strong random value in production`;
    case "too_short":
      return `${name} must be at least ${MIN_SECRET_LENGTH} characters in production`;
    case "known_placeholder":
      return `${name} still uses a placeholder value that is published in this repository — generate a new secret (e.g. \`openssl rand -hex 32\`)`;
    case "low_entropy":
      return `${name} is not random enough to be a production secret`;
  }
}
