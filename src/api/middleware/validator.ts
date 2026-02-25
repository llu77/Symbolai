// ============================================================
// src/api/middleware/validator.ts — Zod Validation Middleware
// ============================================================

import type { Context, Next } from 'hono';
import type { ZodSchema } from 'zod';
import { ValidationError } from '../../types/errors';

export function validate(schema: ZodSchema) {
  return async (c: Context, next: Next) => {
    const body = await c.req.json().catch(() => ({}));
    const result = schema.safeParse(body);

    if (!result.success) {
      const errors: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const path = issue.path.join('.');
        if (!errors[path]) errors[path] = [];
        errors[path].push(issue.message);
      }
      throw new ValidationError('بيانات غير صالحة', errors);
    }

    c.set('validatedBody', result.data);
    await next();
  };
}
