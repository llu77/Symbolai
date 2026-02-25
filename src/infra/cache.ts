// ============================================================
// src/infra/cache.ts — Multi-layer Cache Manager
// ============================================================

import type Redis from 'ioredis';
import { logger } from '../lib/logger';

export class CacheManager {
  constructor(private redis: Redis | null) {}

  async get<T>(key: string): Promise<T | null> {
    if (!this.redis) return null;
    try {
      const raw = await this.redis.get(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch (err) {
      logger.warn({ err, key }, 'Cache get failed');
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    if (!this.redis) return;
    try {
      const ttl = ttlSeconds || this.inferTTL(key);
      await this.redis.set(key, JSON.stringify(value), 'EX', ttl);
    } catch (err) {
      logger.warn({ err, key }, 'Cache set failed');
    }
  }

  async del(key: string): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.del(key);
    } catch (err) {
      logger.warn({ err, key }, 'Cache del failed');
    }
  }

  private inferTTL(key: string): number {
    if (key.startsWith('embed:'))   return 86400;    // 24 hours
    if (key.startsWith('search:'))  return 300;      // 5 minutes
    if (key.startsWith('manus:'))   return 120;      // 2 minutes
    if (key.startsWith('intent:'))  return 60;       // 1 minute
    if (key.startsWith('profile:')) return 3600;     // 1 hour
    return 300; // Default: 5 minutes
  }
}
