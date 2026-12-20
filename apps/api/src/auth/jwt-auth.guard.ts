import { Injectable, ExecutionContext, UnauthorizedException, ServiceUnavailableException, HttpException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { createHash } from 'node:crypto';
import { verify } from './jwt-lib.js';
import { getJwtSecret } from './jwt-config.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';
import { assertOrganizationOperableAuth } from '../common/org-operable.js';
import { prisma } from '../common/prisma.js';

type AuthUser = {
  sub: string;
  email?: string;
  role: string;
  orgId: string | null;
  impersonatorId?: string;
  apiKeyId?: string;
  apiKeyScopes?: string[];
  authType?: 'jwt' | 'api_key';
};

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

    // Registered globally *and* on individual controllers: when the global guard
    // already authenticated this request, the route-level guard is a no-op
    // instead of a second user lookup against the database.
    if ((request as Request & { user?: AuthUser }).user) return true;

    const token = extractToken(request);
    if (!token) throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Authentication required' });

    if (token.startsWith('ak_live_')) {
      const apiUser = await authenticateApiKey(token);
      (request as Request & { user: AuthUser }).user = apiUser;
      return true;
    }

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
      await assertOrganizationOperableAuth(user.organizationId);
      const { assertRoleAllowedDuringMaintenance } = await import(
        '../platform-settings/platform-settings.service.js'
      );
      await assertRoleAllowedDuringMaintenance(user.role);
      (request as Request & { user: AuthUser }).user = {
        ...payload,
        role: user.role,
        orgId: user.organizationId,
        authType: 'jwt',
        ...(payload.impersonatorId ? { impersonatorId: payload.impersonatorId } : {}),
      };
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      if (err instanceof ServiceUnavailableException) throw err;
      if (err instanceof HttpException) throw err;
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'Invalid or expired token' });
    }
  }
}

function hashKey(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

async function authenticateApiKey(raw: string): Promise<AuthUser> {
  const key = await prisma.apiKey.findUnique({ where: { keyHash: hashKey(raw) } });
  if (!key || key.status !== 'active') {
    throw new UnauthorizedException({ code: 'INVALID_API_KEY', message: 'Invalid or revoked API key' });
  }
  if (!key.organizationId) {
    throw new UnauthorizedException({
      code: 'API_KEY_NO_ORG',
      message: 'API key is not bound to an organization',
    });
  }

  await assertOrganizationOperableAuth(key.organizationId);

  const { assertRoleAllowedDuringMaintenance } = await import(
    '../platform-settings/platform-settings.service.js'
  );
  await assertRoleAllowedDuringMaintenance('TENANT_ADMIN');

  // Fire-and-forget last-used stamp
  void prisma.apiKey
    .update({ where: { id: key.id }, data: { lastUsedAt: new Date() } })
    .catch(() => undefined);

  const scopes = key.scopes?.length ? key.scopes : ['read'];
  return {
    sub: `apikey:${key.id}`,
    role: 'TENANT_ADMIN',
    orgId: key.organizationId,
    apiKeyId: key.id,
    apiKeyScopes: scopes,
    authType: 'api_key',
  };
}

function extractToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice(7);
  if (req.cookies?.accessToken) return req.cookies.accessToken;
  return null;
}
