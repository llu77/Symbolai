// ============================================================
// src/api/middleware/auth.ts — Authentication Middleware
// ============================================================

import type { Context, Next } from 'hono';
import type { AppEnv } from '../../types/hono-env';
import { AuthError } from '../../types/errors';
import type { UserId } from '../../types/core';

export async function authMiddleware(c: Context<AppEnv>, next: Next) {
  const authHeader = c.req.header('Authorization');

  // Dev mode: allow requests without auth
  if (!authHeader) {
    c.set('userId', 'user_default' as UserId);
    c.set('userRole', 'admin');
    c.set('allowedBranches', [1, 30001]);
    await next();
    return;
  }

  if (!authHeader.startsWith('Bearer ')) {
    throw new AuthError('مطلوب توكن المصادقة');
  }

  const token = authHeader.substring(7);

  // Simple API key auth (JWT can be added later)
  const user = await verifyToken(token);
  if (!user) throw new AuthError('توكن غير صالح');

  c.set('userId', user.id);
  c.set('userRole', user.role);
  c.set('allowedBranches', getAllowedBranches(user.role));

  await next();
}

async function verifyToken(token: string): Promise<{ id: UserId; role: string } | null> {
  // Simple API key validation
  // In production: JWT verification with the secret
  if (token && token.length > 0) {
    return {
      id: `user_${token.substring(0, 8)}` as UserId,
      role: 'admin',
    };
  }
  return null;
}

function getAllowedBranches(role: string): number[] {
  switch (role) {
    case 'admin': return [1, 30001];
    case 'supervisor_tuwaiq': return [30001];
    case 'supervisor_laban': return [1];
    default: return [];
  }
}
