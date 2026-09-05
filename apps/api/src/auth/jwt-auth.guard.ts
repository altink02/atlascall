import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { verify } from './jwt-lib.js';
import { getJwtSecret } from './jwt-config.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = extractToken(request);
    if (!token) throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Authentication required' });
    try {
      const payload = verify(token, getJwtSecret()) as {
        sub: string;
        email?: string;
        role?: string;
        orgId?: string | null;
        impersonatorId?: string;
      };
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || !user.active) {
        throw new UnauthorizedException({ code: 'USER_DISABLED', message: 'Account disabled or not found' });
      }
      (request as Request & {
        user: typeof payload & { role: string; orgId: string | null; impersonatorId?: string };
      }).user = {
        ...payload,
        role: user.role,
        orgId: user.organizationId,
        ...(payload.impersonatorId ? { impersonatorId: payload.impersonatorId } : {}),
      };
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'Invalid or expired token' });
    }
  }
}

function extractToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice(7);
  if (req.cookies?.accessToken) return req.cookies.accessToken;
  return null;
}
