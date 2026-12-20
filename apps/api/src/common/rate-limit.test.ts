import { beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_RATE_LIMIT_BUCKETS,
  checkRateLimit,
  checkRateLimitDistributed,
  rateLimitKey,
  rateLimitStats,
  resetRateLimits,
} from './rate-limit.js';
import { getRedisClient, redisConfigured, resetRedisClient } from './redis-client.js';

beforeEach(() => {
  resetRateLimits();
});

describe('checkRateLimit', () => {
  it('allows requests under the limit', () => {
    const key = `test-${Date.now()}-a`;
    expect(checkRateLimit(key, 3, 60_000)).toBe(true);
    expect(checkRateLimit(key, 3, 60_000)).toBe(true);
    expect(checkRateLimit(key, 3, 60_000)).toBe(true);
  });

  it('blocks requests over the limit', () => {
    const key = `test-${Date.now()}-b`;
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(false);
  });

  it('resets the window once it expires', () => {
    const now = 1_000_000;
    expect(checkRateLimit('k', 1, 1_000, now)).toBe(true);
    expect(checkRateLimit('k', 1, 1_000, now + 10)).toBe(false);
    expect(checkRateLimit('k', 1, 1_000, now + 1_001)).toBe(true);
  });

  it('keeps distinct keys independent', () => {
    expect(checkRateLimit(rateLimitKey('1.1.1.1', 'POST:/auth/login'), 1, 60_000)).toBe(true);
    expect(checkRateLimit(rateLimitKey('2.2.2.2', 'POST:/auth/login'), 1, 60_000)).toBe(true);
  });

  it('does not grow without bound when keys rotate (memory-leak regression)', () => {
    const now = 2_000_000;
    for (let i = 0; i < MAX_RATE_LIMIT_BUCKETS + 500; i++) {
      checkRateLimit(`rotating-ip-${i}:POST:/auth/login`, 5, 60_000, now + i);
    }
    const stats = rateLimitStats();
    expect(stats.size).toBeLessThanOrEqual(MAX_RATE_LIMIT_BUCKETS);
    expect(stats.max).toBe(MAX_RATE_LIMIT_BUCKETS);
  });

  it('drops expired buckets during the periodic sweep', () => {
    const start = 3_000_000;
    for (let i = 0; i < 50; i++) {
      checkRateLimit(`old-${i}`, 1, 1_000, start);
    }
    expect(rateLimitStats().size).toBe(50);

    // Well past every window and past the sweep interval.
    checkRateLimit('fresh', 1, 60_000, start + 120_000);
    expect(rateLimitStats().size).toBe(1);
  });
});

describe('checkRateLimitDistributed', () => {
  function fakeRedis(options: { fail?: boolean } = {}) {
    const store = new Map<string, number>();
    const ttl = new Map<string, number>();
    return {
      store,
      ttl,
      incr: async (key: string) => {
        if (options.fail) throw new Error('redis down');
        const next = (store.get(key) ?? 0) + 1;
        store.set(key, next);
        return next;
      },
      pexpire: async (key: string, ms: number) => {
        ttl.set(key, ms);
        return 1;
      },
    };
  }

  it('allows requests up to the limit and blocks beyond it', async () => {
    const redis = fakeRedis();
    expect(await checkRateLimitDistributed(redis, 'ip:route', 2, 60_000)).toBe(true);
    expect(await checkRateLimitDistributed(redis, 'ip:route', 2, 60_000)).toBe(true);
    expect(await checkRateLimitDistributed(redis, 'ip:route', 2, 60_000)).toBe(false);
  });

  it('sets the window TTL only on the first increment', async () => {
    const redis = fakeRedis();
    await checkRateLimitDistributed(redis, 'k1', 5, 30_000);
    expect(redis.ttl.get('ratelimit:k1')).toBe(30_000);
    await checkRateLimitDistributed(redis, 'k1', 5, 30_000);
    expect(redis.store.get('ratelimit:k1')).toBe(2);
  });

  it('keeps counters independent per key', async () => {
    const redis = fakeRedis();
    expect(await checkRateLimitDistributed(redis, 'a', 1, 1_000)).toBe(true);
    expect(await checkRateLimitDistributed(redis, 'b', 1, 1_000)).toBe(true);
    expect(await checkRateLimitDistributed(redis, 'a', 1, 1_000)).toBe(false);
  });

  it('returns null when Redis fails so the caller can fall back', async () => {
    const redis = fakeRedis({ fail: true });
    expect(await checkRateLimitDistributed(redis, 'k', 5, 1_000)).toBeNull();
  });
});

describe('getRedisClient', () => {
  it('does not touch Redis when REDIS_URL is unset', async () => {
    resetRedisClient();
    await expect(getRedisClient({} as NodeJS.ProcessEnv)).resolves.toBeNull();
  });

  it('reports configuration from REDIS_URL', () => {
    expect(redisConfigured({} as NodeJS.ProcessEnv)).toBe(false);
    expect(redisConfigured({ REDIS_URL: 'redis://localhost:6379' } as NodeJS.ProcessEnv)).toBe(true);
  });
});
