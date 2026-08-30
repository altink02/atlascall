const DEV_FALLBACK = 'dev-secret-change-in-production';

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    if (!secret || secret === DEV_FALLBACK) {
      throw new Error('JWT_SECRET must be set to a strong random value in production');
    }
    return secret;
  }
  return secret || DEV_FALLBACK;
}
