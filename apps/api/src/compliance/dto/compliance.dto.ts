import { z } from 'zod';

export const CreateSuppressionSchema = z.object({
  phone: z.string().min(6),
  reason: z.enum(['user_requested', 'legal', 'wrong_number', 'internal_blacklist', 'other']).default('other'),
  permanent: z.boolean().default(true),
  expiresAt: z.string().datetime().optional(),
  source: z.string().optional(),
});

export const BulkSuppressionSchema = z.object({
  phones: z.array(z.string()).min(1).max(5000),
  reason: z.enum(['user_requested', 'legal', 'wrong_number', 'internal_blacklist', 'other']).default('other'),
  permanent: z.boolean().default(true),
});

export const CheckEligibilitySchema = z.object({
  leadId: z.string(),
  campaignId: z.string(),
  agentId: z.string().optional(),
});
