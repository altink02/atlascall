import { z } from 'zod';

export const RejectRegistrationSchema = z.object({
  reason: z.string().min(3).max(500),
});

export const UpdateOrganizationSchema = z.object({
  name: z.string().min(2).optional(),
  manualSuspend: z.boolean().optional(),
});

export const PlatformUpdateUserSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().min(2).optional(),
  role: z.enum(['TENANT_ADMIN', 'SUPERVISOR', 'AGENT', 'PLATFORM_SUPER_ADMIN']).optional(),
  active: z.boolean().optional(),
});

export const ResetPasswordSchema = z.object({
  newPassword: z.string().min(8),
});

export const CreateTenantSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  planCode: z.enum(['starter', 'growth', 'scale', 'enterprise']).default('growth'),
  adminEmail: z.string().email(),
  adminName: z.string().min(2),
  adminPassword: z.string().min(8),
  country: z.string().length(2).default('FR'),
});

export type RejectRegistrationDto = z.infer<typeof RejectRegistrationSchema>;
export type UpdateOrganizationDto = z.infer<typeof UpdateOrganizationSchema>;
export type PlatformUpdateUserDto = z.infer<typeof PlatformUpdateUserSchema>;
export type ResetPasswordDto = z.infer<typeof ResetPasswordSchema>;
export type CreateTenantDto = z.infer<typeof CreateTenantSchema>;
