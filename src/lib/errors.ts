// ============================================================
// src/lib/errors.ts — Global error handler for Hono
// ============================================================

import type { Context } from 'hono';
import { AppError } from '../types/errors';
import { logger } from './logger';

export function globalErrorHandler(err: Error, c: Context) {
  const requestId = c.get('requestId') || 'unknown';

  if (err instanceof AppError) {
    logger.warn({
      requestId,
      code: err.code,
      message: err.message,
      metadata: err.metadata,
    }, 'Application error');

    return c.json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.metadata && { details: err.metadata }),
      },
    }, err.statusCode as any);
  }

  // Unexpected error
  logger.error({ requestId, err: err.message, stack: err.stack }, 'Unexpected error');
  return c.json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'حدث خطأ غير متوقع. يرجى المحاولة لاحقاً.',
    },
  }, 500);
}
