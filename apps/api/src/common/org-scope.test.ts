import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { assertTenantAccess } from './org-scope.js';

describe('assertTenantAccess', () => {
  it('allows platform super admin on any org', () => {
    expect(() => assertTenantAccess('PLATFORM_SUPER_ADMIN', null, 'org_other')).not.toThrow();
  });

  it('allows same-tenant access', () => {
    expect(() => assertTenantAccess('TENANT_ADMIN', 'org_a', 'org_a')).not.toThrow();
  });

  it('blocks cross-tenant access for every tenant role', () => {
    for (const role of ['TENANT_ADMIN', 'SUPERVISOR', 'AGENT', 'VIEWER']) {
      expect(() => assertTenantAccess(role, 'org_a', 'org_b')).toThrow(ForbiddenException);
    }
  });

  it('blocks missing org context', () => {
    expect(() => assertTenantAccess('AGENT', null, 'org_a')).toThrow(ForbiddenException);
    expect(() => assertTenantAccess('VIEWER', undefined, 'org_a')).toThrow(ForbiddenException);
  });

  it('blocks IDOR-style swapped org ids', () => {
    expect(() => assertTenantAccess('SUPERVISOR', 'org_victim', 'org_attacker')).toThrow(
      ForbiddenException,
    );
  });
});
