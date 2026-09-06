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
  TELEPHONY_PROVIDER: z
    .enum(["mock", "asterisk", "vicidial", "twilio", "telnyx", "commpeak", "unconfigured"])
    .default("unconfigured"),
  SIP_PROVIDER: z.string().optional(),
  SIP_USERNAME: z.string().optional(),
  SIP_PASSWORD: z.string().optional(),
  SIP_DOMAIN: z.string().optional(),
  SIP_PORT: z.string().optional(),
  SIP_TRANSPORT: z.string().optional(),
  SIP_CHANNEL_LIMIT: z.string().optional(),
  SIP_WS_URL: z.string().optional(),
  SIP_CALLER_ID: z.string().optional(),
  SIP_TECH_PREFIX: z.string().optional(),
  ALLOW_DEMO_NUMBERS: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  ALLOW_DEMO_ENTITLEMENTS: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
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
  NUMBER_PROVIDER: z
    .enum(["mock", "telnyx", "twilio", "ovh", "unconfigured"])
    .default("unconfigured"),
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
