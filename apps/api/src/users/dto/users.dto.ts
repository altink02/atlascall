import { z } from 'zod';

export const CreateUserSchema = z
  .object({
    email: z.string().email(),
    name: z.string().min(2),
    /** Required unless inviteByEmail — admin sets initial password. */
    password: z.string().min(8).optional(),
    role: z.enum(['TENANT_ADMIN', 'SUPERVISOR', 'AGENT', 'VIEWER']),
    /** Required when caller is PLATFORM_SUPER_ADMIN (no tenant context). */
    organizationId: z.string().min(1).optional(),
    /**
     * When true, user gets a set-password email (SMTP required).
     * Password may be omitted; a random hash is stored until they set one.
     */
    inviteByEmail: z.boolean().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.inviteByEmail) return;
    if (!val.password || val.password.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'password (min 8) required unless inviteByEmail is true',
        path: ['password'],
      });
    }
  });

export const UpdateUserSchema = z.object({
  active: z.boolean().optional(),
  role: z.enum(['TENANT_ADMIN', 'SUPERVISOR', 'AGENT', 'VIEWER']).optional(),
  name: z.string().min(2).optional(),
  /** Org SIP IntegrationConfig id; null clears. Omit to leave unchanged. */
  integrationId: z.string().min(1).nullable().optional(),
  /** Org CallerId id; null clears. Omit to leave unchanged. */
  callerIdId: z.string().min(1).nullable().optional(),
});

export type CreateUserDto = z.infer<typeof CreateUserSchema>;
export type UpdateUserDto = z.infer<typeof UpdateUserSchema>;
