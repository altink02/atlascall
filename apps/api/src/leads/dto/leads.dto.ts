import { z } from 'zod';

export const CreateLeadSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  company: z.string().optional(),
  jobTitle: z.string().optional(),
  phone: z.string().min(8),
  secondaryPhone: z.string().optional(),
  email: z.string().email().optional(),
  country: z.string().default("FR"),
  region: z.string().optional(),
  city: z.string().optional(),
  address: z.string().optional(),
  source: z.string().optional(),
  status: z.enum(["new","contacted","qualified","interested","appointment","proposal","won","lost","callback","no_answer","busy","do_not_call"]).optional(),
  priority: z.enum(["low","normal","high","urgent"]).optional(),
  consentStatus: z.enum(["unknown","granted","denied","expired"]).optional(),
  consentSource: z.string().optional(),
  consentDate: z.string().datetime().optional(),
  consentProof: z.string().optional(),
  tags: z.array(z.string()).optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
  notes: z.string().optional(),
});

export const UpdateLeadSchema = CreateLeadSchema.partial();

/** Bounded, enumerated bulk operations — unbounded id lists are a DoS vector. */
export const BulkLeadActionSchema = z
  .object({
    action: z.enum(['delete', 'tag']),
    leadIds: z.array(z.string().min(1)).min(1).max(1000),
    tags: z.array(z.string().min(1).max(50)).max(50).optional(),
  })
  .refine((body) => body.action !== 'tag' || (body.tags?.length ?? 0) > 0, {
    message: 'tags are required for the tag action',
    path: ['tags'],
  });

export const LeadFilterSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.string().optional(),
  priority: z.string().optional(),
  search: z.string().optional(),
  campaignId: z.string().optional(),
  agentId: z.string().optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
});

export type CreateLeadDto = z.infer<typeof CreateLeadSchema>;
export type UpdateLeadDto = z.infer<typeof UpdateLeadSchema>;
export type LeadFilterDto = z.infer<typeof LeadFilterSchema>;
export type BulkLeadActionDto = z.infer<typeof BulkLeadActionSchema>;
