import { z } from 'zod';

/** Spec break codes — stored in AgentPresence.pauseReason when status=paused. */
export const BREAK_CODES = [
  'lunch',
  'break',
  'meeting',
  'training',
  'technical_issue',
  'after_call_work',
] as const;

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

export const DialerStateSchema = z
  .object({
    campaignId: z.string().optional(),
    status: z.enum(['offline', 'ready', 'on_call', 'paused', 'wrap_up']).optional(),
    pauseReason: z.enum(BREAK_CODES).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.status === 'paused' && !val.pauseReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `pauseReason required when paused (${BREAK_CODES.join(', ')})`,
        path: ['pauseReason'],
      });
    }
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

export const RenewLeaseSchema = z.object({
  campaignId: z.string().min(1),
  leadId: z.string().min(1),
  leaseToken: z.string().min(8),
});
