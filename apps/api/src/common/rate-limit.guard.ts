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
import { checkRateLimit, rateLimitKey } from './rate-limit.js';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!options) return true;

    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const ip = req.ip ?? req.socket?.remoteAddress ?? 'unknown';
    const route = `${req.method}:${req.url?.split('?')[0] ?? 'unknown'}`;
    const key = rateLimitKey(ip, route);

    if (!checkRateLimit(key, options.limit, options.windowMs)) {
      throw new HttpException(
        { code: 'RATE_LIMITED', message: 'Too many requests — try again later' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}
