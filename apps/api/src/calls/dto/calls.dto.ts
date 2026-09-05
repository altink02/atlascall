import { z } from 'zod';

export const DialSchema = z.object({
  leadId: z.string().min(1),
  campaignId: z.string().optional(),
  toNumber: z.string().min(8),
  fromNumber: z.string().min(8).optional(),
  integrationId: z.string().min(1).optional(),
  callerId: z.string().min(8).optional(),
  idempotencyKey: z.string().min(8).optional(),
});

export const HangupSchema = z.object({
  callId: z.string().min(1),
});

export const ListCallsSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  status: z.string().optional(),
  agentId: z.string().optional(),
  provider: z.string().optional(),
  q: z.string().optional(),
  orgId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type DialDto = z.infer<typeof DialSchema>;
export type HangupDto = z.infer<typeof HangupSchema>;
export type ListCallsDto = z.infer<typeof ListCallsSchema>;
