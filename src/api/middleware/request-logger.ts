// ============================================================
// src/api/middleware/request-logger.ts — Request Logging
// ============================================================

import type { Context, Next } from 'hono';
import type { AppEnv } from '../../types/hono-env';
import { createId, type RequestId } from '../../types/core';
import { logger } from '../../lib/logger';

export async function requestLogger(c: Context<AppEnv>, next: Next) {
  const requestId = createId<RequestId>('req');
  const startTime = Date.now();

  c.set('requestId', requestId);

  const method = c.req.method;
  const path = c.req.path;

  logger.info({ requestId, method, path }, 'Request started');

  await next();

  const latencyMs = Date.now() - startTime;
  const status = c.res.status;

  logger.info({ requestId, method, path, status, latencyMs }, 'Request completed');
}
