import {
  Injectable,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { can, type Permission } from '@atlascall/rbac';
import { PERMISSIONS_KEY } from './rbac.decorator.js';

@Injectable()
export class PermissionsGuard {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const permissions =
      this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (permissions.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user?.role) {
      throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Authentication required' });
    }

    const allowed = permissions.some((p) => can(user.role, p));
    if (!allowed) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Insufficient permissions' });
    }

    // API keys with only `read` scope cannot hit manage/mutate permissions.
    if (user.authType === 'api_key') {
      const scopes: string[] = Array.isArray(user.apiKeyScopes) ? user.apiKeyScopes : [];
      const hasWrite = scopes.includes('write') || scopes.includes('*');
      const needsWrite = permissions.some(
        (p) =>
          p.includes('.manage') ||
          p.includes('.create') ||
          p.includes('.delete') ||
          p === 'agent.dial' ||
          p === 'agent.autodial',
      );
      if (needsWrite && !hasWrite) {
        throw new ForbiddenException({
          code: 'API_KEY_READ_ONLY',
          message: 'API key lacks write scope',
        });
      }
    }

    return true;
  }
}
