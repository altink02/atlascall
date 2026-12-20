/**
 * Shared Redis access for cross-process state (rate limiting today; refresh
 * tokens and health checks still create their own clients — see
 * docs/PROJECT_REVIEW.md §9).
 *
 * Only connects when `REDIS_URL` is configured: an API deployed without Redis
 * must not pay a connection timeout on every request, and the caller decides
 * what to do when Redis is absent (the rate limiter falls back to memory).
 */
export type RedisCounterClient = {
  incr(key: string): Promise<number>;
  pexpire(key: string, ms: number): Promise<unknown>;
  pttl?(key: string): Promise<number>;
  disconnect?: () => void;
};

let clientPromise: Promise<RedisCounterClient | null> | null = null;

export function redisConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.REDIS_URL?.trim());
}

/** Resolve the shared client once; resolves to null when unavailable. */
export function getRedisClient(env: NodeJS.ProcessEnv = process.env): Promise<RedisCounterClient | null> {
  if (!redisConfigured(env)) return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = (async () => {
      try {
        type RedisCtor = new (url: string, options?: object) => RedisCounterClient & {
          connect(): Promise<void>;
        };
        const Redis = (await import("ioredis")).default as unknown as RedisCtor;
        const client = new Redis((env.REDIS_URL as string).trim(), {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          retryStrategy: () => null,
          enableOfflineQueue: false,
        });
        await client.connect();
        return client;
      } catch (err) {
        console.warn(
          `[redis] unavailable (${err instanceof Error ? err.message : String(err)}); falling back to in-process state`,
        );
        return null;
      }
    })();
  }
  return clientPromise;
}

/** Test hook — forget the cached client/connection attempt. */
export function resetRedisClient(): void {
  clientPromise = null;
}
