// ============================================================
// src/lib/logger.ts — Pino structured logger
// ============================================================

import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV !== 'production'
    ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } }
    : undefined,
  base: { service: 'symbol-ai' },
});

export type Logger = typeof logger;
