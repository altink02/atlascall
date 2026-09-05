import { z } from 'zod';

const E164Schema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Caller ID must be a valid E.164 number');

export const ListCallerIdsSchema = z.object({
  orgId: z.string().min(1).optional(),
});

export const CreateCallerIdSchema = z.object({
  organizationId: z.string().min(1).optional(),
  integrationId: z.string().min(1).optional(),
  e164: E164Schema,
  label: z.string().trim().max(120).optional(),
  enabled: z.boolean().default(true),
  isDefault: z.boolean().default(false),
});

export const UpdateCallerIdSchema = z
  .object({
    integrationId: z.string().min(1).nullable().optional(),
    e164: E164Schema.optional(),
    label: z.string().trim().max(120).nullable().optional(),
    enabled: z.boolean().optional(),
    isDefault: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');
