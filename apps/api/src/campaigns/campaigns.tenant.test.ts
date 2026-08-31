import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { assertTenantAccess } from '../common/org-scope.js';

describe('campaign tenant boundary (validateForStart pattern)', () => {
  it('blocks cross-tenant campaign validation', () => {
    expect(() => assertTenantAccess('TENANT_ADMIN', 'org_a', 'org_b')).toThrow(ForbiddenException);
  });

  it('allows same-tenant validation', () => {
    expect(() => assertTenantAccess('TENANT_ADMIN', 'org_a', 'org_a')).not.toThrow();
  });
});
