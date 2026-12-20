type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * Hard cap on tracked buckets. Without it, a client rotating IPs (or a burst of
 * unique keys) grows this Map for the lifetime of the process — a slow memory
 * leak that eventually restarts the API on a small instance.
 */
export const MAX_RATE_LIMIT_BUCKETS = 10_000;

/** Expired buckets are only swept periodically, not on every request. */
const SWEEP_INTERVAL_MS = 30_000;
let lastSweepAt = 0;

function sweep(now: number): void {
  for (const [key, bucket] of buckets) {
    if (now >= bucket.resetAt) buckets.delete(key);
  }
  lastSweepAt = now;
}

/** Make room for a new key when the cap is reached: drop the oldest bucket. */
function evictOldest(): void {
  const oldest = buckets.keys().next();
  if (!oldest.done) buckets.delete(oldest.value);
}

/** Simple in-memory sliding-window rate limiter (per process). */
export function checkRateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (now - lastSweepAt >= SWEEP_INTERVAL_MS) sweep(now);

  const bucket = buckets.get(key);
  if (bucket && now < bucket.resetAt) {
    if (bucket.count >= limit) return false;
    bucket.count += 1;
    return true;
  }

  if (buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    sweep(now);
    while (buckets.size >= MAX_RATE_LIMIT_BUCKETS) evictOldest();
  }
  buckets.set(key, { count: 1, resetAt: now + windowMs });
  return true;
}

export function rateLimitKey(ip: string, route: string): string {
  return `${ip}:${route}`;
}

/**
 * Distributed fixed-window limiter backed by Redis.
 *
 * The in-memory limiter above is per process: with two API replicas a client
 * gets twice the configured budget, and a restart resets every counter. When
 * `REDIS_URL` is configured the guard counts in Redis instead.
 *
 * Returns `null` when Redis fails so the caller can still enforce the
 * in-process limit (degraded but not open).
 */
export async function checkRateLimitDistributed(
  redis: { incr(key: string): Promise<number>; pexpire(key: string, ms: number): Promise<unknown> },
  key: string,
  limit: number,
  windowMs: number,
): Promise<boolean | null> {
  const redisKey = `ratelimit:${key}`;
  try {
    const count = await redis.incr(redisKey);
    if (count === 1) {
      await redis.pexpire(redisKey, windowMs);
    }
    return count <= limit;
  } catch {
    return null;
  }
}

/** Observability/test hook — tracked bucket count and the configured cap. */
export function rateLimitStats(): { size: number; max: number } {
  return { size: buckets.size, max: MAX_RATE_LIMIT_BUCKETS };
}

/** Test hook — drops all buckets. Not used by application code. */
export function resetRateLimits(): void {
  buckets.clear();
  lastSweepAt = 0;
}
