import { ForbiddenException } from '@nestjs/common';

/** Enforce tenant boundary — never trust client-supplied org headers. */
export function assertTenantAccess(
  userRole: string,
  userOrgId: string | null | undefined,
  resourceOrgId: string,
): void {
  if (userRole === 'PLATFORM_SUPER_ADMIN') return;
  if (!userOrgId || userOrgId !== resourceOrgId) {
    throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Cross-tenant access denied' });
  }
}
