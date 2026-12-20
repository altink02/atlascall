import { secretProblemMessage } from '../common/secret-strength.js';

const DEV_FALLBACK = 'dev-secret-change-in-production';

/** Resolve signing secret — lazy, never throws at import time. */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim() || process.env.SESSION_SECRET?.trim();
  if (process.env.NODE_ENV === 'production') {
    if (!secret || secret === DEV_FALLBACK) {
      throw new Error(
        'JWT_SECRET (or SESSION_SECRET) must be set to a strong random value in production',
      );
    }
    const problem = secretProblemMessage('JWT_SECRET (or SESSION_SECRET)', secret);
    if (problem) throw new Error(problem);
    return secret;
  }
  return secret || DEV_FALLBACK;
}
