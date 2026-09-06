import { z } from 'zod';

export const RejectRegistrationSchema = z.object({
  reason: z.string().min(3).max(500),
});

export const UpdateOrganizationSchema = z.object({
  name: z.string().min(2).optional(),
  legalName: z.string().min(2).optional(),
  manualSuspend: z.boolean().optional(),
  status: z.enum(['active', 'trial', 'suspended', 'overdue', 'archived']).optional(),
  billingMode: z.enum(['subscription', 'prepaid', 'pay_per_use', 'hybrid']).optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().min(5).optional(),
  currency: z.string().length(3).optional(),
  notes: z.string().max(2000).optional(),
  suspensionReason: z.string().max(500).optional(),
  minBalanceCents: z.number().int().min(0).optional(),
  lowBalanceThresholdCents: z.number().int().min(0).optional(),
  creditLimitCents: z.number().int().min(0).optional(),
  dailySpendLimitCents: z.number().int().min(0).nullable().optional(),
  monthlySpendLimitCents: z.number().int().min(0).nullable().optional(),
  planCode: z.enum(['starter', 'growth', 'scale', 'enterprise']).optional(),
  orgKind: z.enum(['customer', 'reseller']).optional(),
  parentOrganizationId: z.string().nullable().optional(),
  recordingRetentionDays: z.number().int().min(1).max(3650).optional(),
});

export const PlatformUpdateUserSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().min(2).optional(),
  role: z.enum(['TENANT_ADMIN', 'SUPERVISOR', 'AGENT', 'VIEWER', 'PLATFORM_SUPER_ADMIN']).optional(),
  active: z.boolean().optional(),
  organizationId: z.string().optional(),
});

export const ResetPasswordSchema = z.object({
  newPassword: z.string().min(8),
});

export const CreateTenantSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  planCode: z.enum(['starter', 'growth', 'scale', 'enterprise']).default('growth'),
  billingMode: z.enum(['subscription', 'prepaid', 'pay_per_use', 'hybrid']).default('hybrid'),
  adminEmail: z.string().email(),
  adminName: z.string().min(2),
  adminPassword: z.string().min(8),
  country: z.string().length(2).default('FR'),
  initialBalanceCents: z.number().int().min(0).default(0),
  orgKind: z.enum(['customer', 'reseller']).default('customer'),
  parentOrganizationId: z.string().nullable().optional(),
});

export const PlatformCreateUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(['TENANT_ADMIN', 'SUPERVISOR', 'AGENT', 'VIEWER']),
  organizationId: z.string().min(1),
});

export const QuotaOverrideSchema = z.object({
  resource: z.enum([
    'admins',
    'agents',
    'managers',
    'campaigns',
    'concurrent_calls',
    'dids',
    'seats',
    'calls_per_day',
    'calls_per_month',
  ]),
  limitValue: z.number().int(),
});

export const GrantPackageSchema = z.object({
  label: z.string().min(2),
  minutes: z.number().int().positive(),
  destinationScope: z.string().optional(),
  priority: z.number().int().optional(),
});

export type RejectRegistrationDto = z.infer<typeof RejectRegistrationSchema>;
export type UpdateOrganizationDto = z.infer<typeof UpdateOrganizationSchema>;
export type PlatformUpdateUserDto = z.infer<typeof PlatformUpdateUserSchema>;
export type ResetPasswordDto = z.infer<typeof ResetPasswordSchema>;
export type CreateTenantDto = z.infer<typeof CreateTenantSchema>;
export type PlatformCreateUserDto = z.infer<typeof PlatformCreateUserSchema>;
export type QuotaOverrideDto = z.infer<typeof QuotaOverrideSchema>;
export type GrantPackageDto = z.infer<typeof GrantPackageSchema>;
