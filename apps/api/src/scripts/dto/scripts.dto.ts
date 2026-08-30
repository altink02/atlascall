import { z } from 'zod';

export const ScriptSectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
});

export const ScriptAttachmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  content: z.string(),
});

export const CreateScriptSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  category: z.string().min(1).default('General'),
  sections: z.array(ScriptSectionSchema).default([]),
  bodyText: z.string().optional(),
  notes: z.string().optional(),
  attachments: z.array(ScriptAttachmentSchema).default([]),
  published: z.boolean().optional(),
});

export const UpdateScriptSchema = CreateScriptSchema.partial();

export type CreateScriptDto = z.infer<typeof CreateScriptSchema>;
export type UpdateScriptDto = z.infer<typeof UpdateScriptSchema>;
