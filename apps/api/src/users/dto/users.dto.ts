import { z } from 'zod';

export const CreateUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  password: z.string().min(8),
  role: z.enum(['TENANT_ADMIN', 'SUPERVISOR', 'AGENT', 'VIEWER']),
  /** Required when caller is PLATFORM_SUPER_ADMIN (no tenant context). */
  organizationId: z.string().min(1).optional(),
});

export const UpdateUserSchema = z.object({
  active: z.boolean().optional(),
  role: z.enum(['TENANT_ADMIN', 'SUPERVISOR', 'AGENT', 'VIEWER']).optional(),
  name: z.string().min(2).optional(),
});

export type CreateUserDto = z.infer<typeof CreateUserSchema>;
export type UpdateUserDto = z.infer<typeof UpdateUserSchema>;
