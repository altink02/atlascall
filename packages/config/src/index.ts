import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "staging", "production"])
    .default("development"),
  APP_NAME: z.string().min(1).default("AtlasCall"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  API_URL: z.string().url().default("http://localhost:4000"),
  DATABASE_URL: z.string().min(1).optional(),
  REDIS_URL: z.string().min(1).optional(),
  SESSION_SECRET: z.string().min(32).optional(),
  TELEPHONY_PROVIDER: z.enum(["mock", "asterisk", "vicidial"]).default("mock"),
  ASTERISK_ARI_URL: z.string().optional(),
  ASTERISK_ARI_USER: z.string().optional(),
  ASTERISK_ARI_PASSWORD: z.string().optional(),
  FEATURE_WEBRTC: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  FEATURE_PREDICTIVE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  FEATURE_AI: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  FEATURE_ESPOCRM: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  FEATURE_SAAS_BILLING: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  FEATURE_NUMBER_INVENTORY: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_STARTER: z.string().optional(),
  STRIPE_PRICE_GROWTH: z.string().optional(),
  STRIPE_PRICE_SCALE: z.string().optional(),
  NUMBER_PROVIDER: z.enum(["mock", "telnyx", "twilio", "ovh"]).default("mock"),
  COMPLIANCE_FAIL_CLOSED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
});

export type AtlasEnv = z.infer<typeof envSchema>;

export function parseEnv(
  input: Record<string, string | undefined> = process.env,
): AtlasEnv {
  return envSchema.parse(input);
}
