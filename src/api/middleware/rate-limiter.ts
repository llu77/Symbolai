// ============================================================
// src/api/middleware/rate-limiter.ts — Token Bucket Rate Limiter
// ============================================================

import type { Context, Next } from 'hono';
import type { AppEnv } from '../../types/hono-env';
import { RateLimitError } from '../../types/errors';

interface Bucket {
  tokens: number;
  lastRefill: number;
}

const buckets = new Map<string, Bucket>();
const MAX_TOKENS = 60;
const REFILL_RATE = 1; // tokens per second

export async function rateLimiter(c: Context<AppEnv>, next: Next) {
  const userId = c.get('userId') || c.req.header('x-forwarded-for') || 'anonymous';
  const key = `rl:${userId}`;

  let bucket = buckets.get(key);
  const now = Date.now();

  if (!bucket) {
    bucket = { tokens: MAX_TOKENS, lastRefill: now };
    buckets.set(key, bucket);
  }

  // Refill tokens
  const elapsed = (now - bucket.lastRefill) / 1000;
  bucket.tokens = Math.min(MAX_TOKENS, bucket.tokens + elapsed * REFILL_RATE);
  bucket.lastRefill = now;

  // Check token availability
  if (bucket.tokens < 1) {
    const retryAfterMs = Math.ceil((1 - bucket.tokens) / REFILL_RATE * 1000);
    throw new RateLimitError(retryAfterMs);
  }

  // Consume token
  bucket.tokens -= 1;

  await next();
}
