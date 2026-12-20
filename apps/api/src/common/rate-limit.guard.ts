import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import { RATE_LIMIT_KEY, type RateLimitOptions } from './rate-limit.decorator.js';
import { checkRateLimit, checkRateLimitDistributed, rateLimitKey } from './rate-limit.js';
import { getRedisClient } from './redis-client.js';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!options) return true;

    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const ip = req.ip ?? req.socket?.remoteAddress ?? 'unknown';
    const route = `${req.method}:${req.url?.split('?')[0] ?? 'unknown'}`;
    const key = rateLimitKey(ip, route);

    // Prefer Redis when configured so limits hold across replicas; fall back to
    // the in-process window when Redis is missing or erroring (degraded, not open).
    const redis = await getRedisClient();
    if (redis) {
      const distributed = await checkRateLimitDistributed(redis, key, options.limit, options.windowMs);
      if (distributed === true) return true;
      if (distributed === null && !checkRateLimit(key, options.limit, options.windowMs)) {
        throw this.tooMany();
      }
      if (distributed === null) return true;
      throw this.tooMany();
    }

    if (!checkRateLimit(key, options.limit, options.windowMs)) {
      throw this.tooMany();
    }
    return true;
  }

  private tooMany(): HttpException {
    return new HttpException(
      { code: 'RATE_LIMITED', message: 'Too many requests — try again later' },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
