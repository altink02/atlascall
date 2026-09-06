import { z } from 'zod';
import { SUPPORTED_DIAL_MODES } from '../campaign-rules.js';

export const CampaignFilterSchema = z.object({
  state: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const CreateCampaignSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  scriptId: z.string().optional(),
  integrationId: z.string().optional(),
  callerIdId: z.string().optional(),
  dialMode: z.enum(SUPPORTED_DIAL_MODES).default('preview'),
  phoneNumberId: z.string().optional(),
  maxAttempts: z.number().int().min(1).max(20).default(3),
  retryDelayMin: z.number().int().min(1).default(30),
  concurrency: z.number().int().min(1).max(50).default(1),
  callingHoursStart: z.string().default('09:00'),
  callingHoursEnd: z.string().default('18:00'),
  workingDays: z.array(z.string()).default(['mon', 'tue', 'wed', 'thu', 'fri']),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  agentIds: z.array(z.string()).optional(),
  leadIds: z.array(z.string()).optional(),
});

export const UpdateCampaignSchema = CreateCampaignSchema.partial().extend({
  state: z.enum(['draft', 'testing', 'ready', 'running', 'paused', 'stopped', 'completed', 'archived']).optional(),
  callerIdId: z.string().nullable().optional(),
});

export const CampaignStateActionSchema = z.object({
  action: z.enum(['start', 'pause', 'stop', 'archive', 'activate', 'test']),
});
