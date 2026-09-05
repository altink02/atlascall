import { z } from 'zod';

export const DialNextSchema = z.object({
  campaignId: z.string(),
});

/** Agent-initiated outbound to a typed number (VICIdial external_dial / ManualDialer). */
export const ManualDialSchema = z.object({
  campaignId: z.string(),
  phone: z.string().min(3).max(32),
  leadId: z.string().optional(),
  firstName: z.string().max(80).optional(),
  lastName: z.string().max(80).optional(),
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
