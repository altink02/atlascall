import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const RegisterSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  password: z.string().min(8),
  organizationName: z.string().min(2).optional(),
  planCode: z.enum(['starter', 'growth', 'scale', 'enterprise']).optional(),
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  businessLicense: z.string().min(2).optional(),
  nationalId: z.string().min(2).optional(),
  phone: z.string().min(6).optional(),
  country: z.string().length(2).optional(),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(8),
  newPassword: z.string().min(8),
});

export const UpdateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
});

export type LoginDto = z.infer<typeof LoginSchema>;
export type RegisterDto = z.infer<typeof RegisterSchema>;
export type ChangePasswordDto = z.infer<typeof ChangePasswordSchema>;

export const RefreshSchema = z.object({
  refreshToken: z.string().min(16),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const ResetPasswordWithTokenSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(8),
});
