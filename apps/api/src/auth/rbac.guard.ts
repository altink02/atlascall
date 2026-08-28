import { Injectable, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { can, type Permission } from '@atlascall/rbac';
import type { Request } from 'express';

@Injectable()
export class RbacGuard {
  constructor(private permissions: Permission[]) {}

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const user = (request as any).user;
    if (!user?.role) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Access denied' });
    const hasPermission = this.permissions.every(p => can(user.role, p));
    if (!hasPermission) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Insufficient permissions' });
    return true;
  }
}
