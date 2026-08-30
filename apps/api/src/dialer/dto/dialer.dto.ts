import { z } from 'zod';

export const DialNextSchema = z.object({
  campaignId: z.string(),
});

export const DialerStateSchema = z.object({
  campaignId: z.string().optional(),
  status: z.enum(['offline', 'ready', 'on_call', 'paused', 'wrap_up']).optional(),
  pauseReason: z.string().optional(),
});

export const CompleteWrapUpSchema = z.object({
  callId: z.string(),
  disposition: z.string(),
  notes: z.string().optional(),
  scheduleCallbackAt: z.string().datetime().optional(),
  callbackIn: z.enum(['1h', '3h', 'tomorrow_10am', 'custom']).optional(),
});

export const SkipLeadSchema = z.object({
  campaignId: z.string(),
  leadId: z.string(),
});
