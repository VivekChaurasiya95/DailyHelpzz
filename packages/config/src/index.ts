import { z } from "zod";

export const ApiEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1),
  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  AI_PROVIDER: z
    .enum(["fallback", "gemini", "openai", "bedrock"])
    .default("fallback"),
  AI_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().optional().default(""),
  AWS_REGION: z.string().optional().default("us-east-1"),
  AWS_ACCESS_KEY_ID: z.string().optional().default(""),
  AWS_SECRET_ACCESS_KEY: z.string().optional().default(""),
  AUTH_SECRET: z.string().optional().default(""),
  ENCRYPTION_KEY: z.string().optional().default(""),
});

export type ApiEnv = z.infer<typeof ApiEnvSchema>;

export function loadApiEnv(raw: Record<string, string | undefined>): ApiEnv {
  return ApiEnvSchema.parse(raw);
}
