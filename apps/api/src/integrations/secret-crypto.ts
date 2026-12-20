import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { secretProblemMessage } from '../common/secret-strength.js';

const ALGO = 'aes-256-gcm';

function scryptSalt(): string {
  const fromEnv = process.env.INTEGRATION_SCRYPT_SALT?.trim();
  if (fromEnv) return fromEnv;
  return ['atlascall', 'integration', 'secrets', 'v2'].join('-');
}

function deriveKey(pepper: string): Buffer {
  return scryptSync(pepper, scryptSalt(), 32);
}

/** AES-256-GCM seal — v2 format. */
export function sealSecret(value: string, pepper: string): string {
  const key = deriveKey(pepper);
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v2.${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function unsealSecret(sealed: string, pepper: string): string {
  if (sealed.startsWith('v2.')) {
    const parts = sealed.split('.');
    if (parts.length !== 4) throw new Error('Invalid sealed secret');
    const [, ivB64, tagB64, dataB64] = parts;
    if (!ivB64 || !tagB64 || !dataB64) throw new Error('Invalid sealed secret');
    const key = deriveKey(pepper);
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const data = Buffer.from(dataB64, 'base64url');
    const decipher = createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  }

  // Legacy v1 — base64 + short HMAC (migrate on read)
  return unsealV1(sealed, pepper);
}

function unsealV1(sealed: string, pepper: string): string {
  const parts = sealed.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Invalid sealed secret');
  }
  const [, iv, mac, payload] = parts;
  if (!iv || !mac || !payload) throw new Error('Invalid sealed secret');
  const value = Buffer.from(payload, 'base64url').toString('utf8');
  const expect = createHash('sha256')
    .update(pepper)
    .update(iv)
    .update(value)
    .digest('hex')
    .slice(0, 16);
  const a = Buffer.from(expect);
  const b = Buffer.from(mac);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error('Secret integrity check failed');
  }
  return value;
}

export function requireIntegrationPepper(): string {
  const pepper = process.env.INTEGRATION_SECRETS_PEPPER?.trim() || process.env.SESSION_SECRET?.trim();
  if (process.env.NODE_ENV === 'production') {
    if (!pepper || pepper.length < 32) {
      throw new Error('INTEGRATION_SECRETS_PEPPER (or SESSION_SECRET) must be set to 32+ chars in production');
    }
    const problem = secretProblemMessage('INTEGRATION_SECRETS_PEPPER (or SESSION_SECRET)', pepper);
    if (problem) throw new Error(problem);
    return pepper;
  }
  return pepper ?? 'dev-only-pepper-change-me-32chars!!';
}
