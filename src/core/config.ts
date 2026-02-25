// ============================================================
// src/core/config.ts — Central Configuration
// ============================================================

import { z } from 'zod';

const ConfigSchema = z.object({
  port: z.coerce.number().default(8787),
  logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // LLM
  anthropicApiKey: z.string().min(1, 'ANTHROPIC_API_KEY is required'),
  openaiApiKey: z.string().optional(),

  // Database (optional — graceful degradation)
  databaseUrl: z.string().optional(),
  redisUrl: z.string().optional(),
  qdrantUrl: z.string().optional(),

  // External APIs (optional)
  braveApiKey: z.string().optional(),
  manusApiUrl: z.string().optional(),
  manusApiKey: z.string().optional(),

  // Auth
  jwtSecret: z.string().default('dev-secret-change-in-production'),

  // Limits
  monthlyCostLimitUsd: z.coerce.number().default(50),
});

export type AppConfig = z.infer<typeof ConfigSchema>;

export function loadConfig(): AppConfig {
  return ConfigSchema.parse({
    port: process.env.PORT,
    logLevel: process.env.LOG_LEVEL,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    openaiApiKey: process.env.OPENAI_API_KEY,
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    qdrantUrl: process.env.QDRANT_URL,
    braveApiKey: process.env.BRAVE_API_KEY,
    manusApiUrl: process.env.MANUS_API_URL,
    manusApiKey: process.env.MANUS_API_KEY,
    jwtSecret: process.env.JWT_SECRET,
    monthlyCostLimitUsd: process.env.MONTHLY_COST_LIMIT_USD,
  });
}
