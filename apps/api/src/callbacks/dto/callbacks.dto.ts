import { z } from 'zod';

export const CallbackFilterSchema = z.object({
  status: z.enum(['scheduled', 'due', 'in_progress', 'completed', 'missed', 'cancelled', 'all']).optional().default('all'),
  agentId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const CreateCallbackSchema = z.object({
  leadId: z.string().min(1),
  agentId: z.string().optional(),
  scheduledAt: z.string().datetime(),
  timezone: z.string().default('Europe/Paris'),
  reason: z.string().optional(),
  notes: z.string().optional(),
  campaignId: z.string().optional(),
});

export const UpdateCallbackSchema = z.object({
  scheduledAt: z.string().datetime().optional(),
  timezone: z.string().optional(),
  reason: z.string().optional(),
  notes: z.string().optional(),
  status: z.enum(['scheduled', 'due', 'in_progress', 'completed', 'missed', 'cancelled']).optional(),
  agentId: z.string().optional(),
});

export type CreateCallbackDto = z.infer<typeof CreateCallbackSchema>;
export type UpdateCallbackDto = z.infer<typeof UpdateCallbackSchema>;
