import { z } from "zod";

export const SaleStageSchema = z.enum([
  "new",
  "contacted",
  "qualified",
  "interested",
  "appointment",
  "proposal",
  "won",
  "lost",
]);

export const CreateProductSchema = z.object({
  sku: z.string().min(1).max(64),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  priceCents: z.number().int().min(0),
  currency: z.string().min(3).max(3).default("EUR"),
  commissionPct: z.number().int().min(0).max(100).default(0),
  active: z.boolean().optional(),
});

export const UpdateProductSchema = CreateProductSchema.partial();

export const CreateSaleSchema = z.object({
  leadId: z.string().min(1),
  productId: z.string().min(1).optional(),
  amountCents: z.number().int().min(0).optional(),
  currency: z.string().min(3).max(3).optional(),
  stage: SaleStageSchema.optional(),
  probability: z.number().int().min(0).max(100).optional(),
  notes: z.string().max(4000).optional(),
  agentId: z.string().min(1).optional(),
});

export const UpdateSaleSchema = z.object({
  productId: z.string().min(1).nullable().optional(),
  amountCents: z.number().int().min(0).optional(),
  currency: z.string().min(3).max(3).optional(),
  stage: SaleStageSchema.optional(),
  probability: z.number().int().min(0).max(100).optional(),
  notes: z.string().max(4000).nullable().optional(),
  agentId: z.string().min(1).nullable().optional(),
});

export type CreateProductDto = z.infer<typeof CreateProductSchema>;
export type UpdateProductDto = z.infer<typeof UpdateProductSchema>;
export type CreateSaleDto = z.infer<typeof CreateSaleSchema>;
export type UpdateSaleDto = z.infer<typeof UpdateSaleSchema>;
export type SaleStage = z.infer<typeof SaleStageSchema>;
