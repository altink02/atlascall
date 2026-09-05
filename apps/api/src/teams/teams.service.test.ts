import { describe, expect, it } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { TeamsService } from './teams.service.js';

describe('TeamsService tenant isolation', () => {
  const service = new TeamsService();

  it('PLATFORM_SUPER_ADMIN may pass orgId query', () => {
    expect(service.resolveOrgId('PLATFORM_SUPER_ADMIN', null, 'org_other')).toBe('org_other');
  });

  it('PLATFORM_SUPER_ADMIN falls back to user org', () => {
    expect(service.resolveOrgId('PLATFORM_SUPER_ADMIN', 'org_a', undefined)).toBe('org_a');
  });

  it('PLATFORM_SUPER_ADMIN without org throws', () => {
    expect(() => service.resolveOrgId('PLATFORM_SUPER_ADMIN', null, undefined)).toThrow(
      BadRequestException,
    );
  });

  it('tenant users ignore foreign orgId', () => {
    expect(() => service.resolveOrgId('TENANT_ADMIN', 'org_a', 'org_b')).toThrow(ForbiddenException);
  });

  it('tenant users use their own orgId', () => {
    expect(service.resolveOrgId('SUPERVISOR', 'org_a', undefined)).toBe('org_a');
  });

  it('tenant users without org throw', () => {
    expect(() => service.resolveOrgId('AGENT', null, undefined)).toThrow(ForbiddenException);
  });
});
