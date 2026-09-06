import { z } from 'zod';

export const CreateTeamSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(2000).optional(),
  organizationId: z.string().min(1).optional(),
  maxAgents: z.number().int().min(0).nullable().optional(),
});

export const UpdateTeamSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(2000).nullable().optional(),
  maxAgents: z.number().int().min(0).nullable().optional(),
});

export const AddTeamMemberSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['agent', 'supervisor']).optional(),
});

export type CreateTeamDto = z.infer<typeof CreateTeamSchema>;
export type UpdateTeamDto = z.infer<typeof UpdateTeamSchema>;
export type AddTeamMemberDto = z.infer<typeof AddTeamMemberSchema>;
