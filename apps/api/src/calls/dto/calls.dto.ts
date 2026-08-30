import { z } from 'zod';

export const DialSchema = z.object({
  leadId: z.string().min(1),
  campaignId: z.string().optional(),
  toNumber: z.string().min(8),
  fromNumber: z.string().min(8).optional(),
  idempotencyKey: z.string().min(8).optional(),
});

export const HangupSchema = z.object({
  callId: z.string().min(1),
});

export type DialDto = z.infer<typeof DialSchema>;
export type HangupDto = z.infer<typeof HangupSchema>;
